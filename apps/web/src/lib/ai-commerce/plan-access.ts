import "server-only";

import { prisma } from "@/lib/prisma";
import {
  AI_COMMERCE_SKUS,
  AI_ENTITLEMENT_SOURCE_FREE_MONTHLY,
  AI_ENTITLEMENT_SOURCE_PLAN,
  AI_FREE_MONTHLY_USES,
  AI_PLAN_SKU,
  isAiToolSku,
} from "./flags";
import { getProductDefBySku } from "./catalog";
import { assertPetOwned } from "./entitlement-service";
import { freeUsesRemaining, monthStartSaoPaulo, nextMonthStartSaoPaulo } from "./plan-window";
import { ENTITLEMENT_SOURCE_OFFER_PLAN, toolUseExpiry, toolUsesLeft } from "@/lib/offers/entitlements";
import { writeAiCommerceAudit, AI_AUDIT } from "./audit";

export type AiAllowance = {
  plan: { active: true; remaining: number; allowance: number; periodEnd: string } | null;
  freeRemaining: number;
  freeMonthly: number;
  freeResetsAt: string;
};

async function activePlan(userId: string, now: Date) {
  return prisma.aISubscription.findFirst({
    where: {
      userId,
      sku: AI_PLAN_SKU,
      status: "ACTIVE",
      currentPeriodStart: { lte: now },
      currentPeriodEnd: { gt: now },
    },
    orderBy: { currentPeriodEnd: "desc" },
  });
}

/** Saldo do usuário: plano ativo (se houver) e usos grátis do mês. */
export async function getAiAllowance(userId: string, now = new Date()): Promise<AiAllowance> {
  const [plan, offerPlans, freeUsed] = await Promise.all([
    activePlan(userId, now),
    toolUsesLeft(userId, now),
    prisma.aIEntitlement.count({
      where: { userId, source: AI_ENTITLEMENT_SOURCE_FREE_MONTHLY, createdAt: { gte: monthStartSaoPaulo(now) } },
    }),
  ]);
  return {
    plan: offerPlans.length
      ? {
          active: true,
          remaining: offerPlans.reduce((s, x) => s + x.remaining, 0) + (plan ? Math.max(0, plan.usageAllowance - plan.usageCount) : 0),
          allowance: offerPlans.reduce((s, x) => s + x.allowance, 0) + (plan?.usageAllowance ?? 0),
          periodEnd: offerPlans[0]!.plan.endsAt.toISOString(),
        }
      : plan
      ? {
          active: true,
          remaining: Math.max(0, plan.usageAllowance - plan.usageCount),
          allowance: plan.usageAllowance,
          periodEnd: plan.currentPeriodEnd.toISOString(),
        }
      : null,
    freeRemaining: freeUsesRemaining(freeUsed, AI_FREE_MONTHLY_USES),
    freeMonthly: AI_FREE_MONTHLY_USES,
    freeResetsAt: nextMonthStartSaoPaulo(now).toISOString(),
  };
}

/**
 * Sem compra avulsa disponível: tenta liberar 1 uso pelo plano EccoPet AI e,
 * se não houver plano com saldo, pelos usos grátis do mês. Retorna null se nenhum couber.
 */
export async function grantFromPlanOrFreeQuota(params: {
  userId: string;
  petId: string;
  sku: string;
  now?: Date;
}) {
  if (!isAiToolSku(params.sku)) return null;
  await assertPetOwned(params.userId, params.petId);
  const def = getProductDefBySku(params.sku);
  if (!def) return null;
  const now = params.now ?? new Date();
  const product = await prisma.aIProduct.findUnique({ where: { sku: params.sku }, select: { id: true } });
  const activation = def.billingType === "ACTIVATION";

  const granted = await prisma.$transaction(async (tx) => {
    // Serializa por usuário: dois cliques simultâneos não estouram a franquia.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`ai-allowance:${params.userId}`}))`;

    const base = {
      userId: params.userId,
      petId: params.petId,
      sku: params.sku,
      productId: product?.id ?? null,
      status: activation ? ("ACTIVE" as const) : ("AVAILABLE" as const),
      usageLimit: 1,
      usageCount: 0,
      purchasedAt: now,
      activatedAt: activation ? now : null,
    };

    const plan = await tx.aISubscription.findFirst({
      where: {
        userId: params.userId,
        sku: AI_PLAN_SKU,
        status: "ACTIVE",
        currentPeriodStart: { lte: now },
        currentPeriodEnd: { gt: now },
      },
      orderBy: { currentPeriodEnd: "desc" },
    });
    if (plan && plan.usageCount < plan.usageAllowance) {
      await tx.aISubscription.update({ where: { id: plan.id }, data: { usageCount: { increment: 1 } } });
      return tx.aIEntitlement.create({
        data: { ...base, source: AI_ENTITLEMENT_SOURCE_PLAN, subscriptionId: plan.id, expiresAt: plan.currentPeriodEnd },
      });
    }

    // Planos da tabela (One e AI): franquia mensal de usos das ferramentas.
    const offerPlan = (await toolUsesLeft(params.userId, now, tx)).find((x) => x.remaining > 0);
    if (offerPlan && !activation) {
      return tx.aIEntitlement.create({
        data: { ...base, source: ENTITLEMENT_SOURCE_OFFER_PLAN, expiresAt: toolUseExpiry(offerPlan.plan) },
      });
    }

    // Ativação do Pet Health Profile não entra nos usos grátis.
    if (params.sku === AI_COMMERCE_SKUS.HEALTH_PROFILE) return null;
    const used = await tx.aIEntitlement.count({
      where: {
        userId: params.userId,
        source: AI_ENTITLEMENT_SOURCE_FREE_MONTHLY,
        createdAt: { gte: monthStartSaoPaulo(now) },
      },
    });
    if (freeUsesRemaining(used, AI_FREE_MONTHLY_USES) <= 0) return null;
    return tx.aIEntitlement.create({
      data: { ...base, source: AI_ENTITLEMENT_SOURCE_FREE_MONTHLY, expiresAt: nextMonthStartSaoPaulo(now) },
    });
  });

  if (granted) {
    if (activation) {
      await prisma.petHealthProfile.upsert({
        where: { petId: params.petId },
        create: { petId: params.petId, userId: params.userId, activatedFromEntitlementId: granted.id },
        update: { activatedFromEntitlementId: granted.id },
      });
    }
    await writeAiCommerceAudit({
      userId: params.userId,
      action: AI_AUDIT.ENTITLEMENT_CREATED,
      sku: params.sku,
      entitlementId: granted.id,
      metadata: { source: granted.source, capabilityId: def.capabilityId },
    }).catch(() => undefined);
  }
  return granted;
}

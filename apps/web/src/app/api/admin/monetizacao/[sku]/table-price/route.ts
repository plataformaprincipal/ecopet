import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit-log";
import { ensureAiCommerceProducts } from "@/lib/ai-commerce/product-service";
import { aiDefForSku, aiPriceCrossRef } from "@/lib/monetization/ai-pricing";
import { isMissingTable } from "@/lib/monetization/registry";
import { skuProfile } from "@/lib/monetization/classify";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ sku: string }> };

/** GET: cruzamento preço atual × tabela (preço, franquia, custo, margem) e versões de preço. */
export async function GET(_req: Request, ctx: Ctx) {
  const { sku: raw } = await ctx.params;
  const sku = decodeURIComponent(raw);
  const { error } = await requireAdmin({ path: `/api/admin/monetizacao/${sku}/table-price` });
  if (error) return error;
  const def = aiDefForSku(sku);
  if (!def) return apiFailure("NOT_AI_SKU", "NOT_AI_SKU", 404);
  const product = await prisma.aIProduct.findUnique({
    where: { sku },
    include: { prices: { orderBy: { version: "desc" }, take: 10 } },
  });
  return apiSuccess({ crossRef: aiPriceCrossRef(def), prices: product?.prices ?? [] });
}

const Body = z.object({
  reason: z.string().trim().min(10).max(1000),
  /** Vigência. Sem data = a partir de agora. Pedidos já pagos mantêm as condições da compra. */
  effectiveFrom: z.string().datetime().optional(),
});

/**
 * POST: aplica o preço e as condições da oferta da tabela comercial como nova versão de
 * AIProductPrice (ADMIN_CONFIRMED). Ação explícita do Admin, auditada; não altera pedidos pagos.
 */
export async function POST(req: Request, ctx: Ctx) {
  const { sku: raw } = await ctx.params;
  const sku = decodeURIComponent(raw);
  const { user, error } = await requireAdmin({ path: `/api/admin/monetizacao/${sku}/table-price` });
  if (error || !user) return error!;
  const def = aiDefForSku(sku);
  if (!def) return apiFailure("NOT_AI_SKU", "NOT_AI_SKU", 404);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiFailure("INVALID_BODY", "INVALID_BODY", 400);
  const xref = aiPriceCrossRef(def);
  if (xref.status !== "TABLE_MATCH" || !xref.tablePriceCents || !xref.tableTerms) {
    return apiFailure("NO_TABLE_OFFER", "NO_TABLE_OFFER", 409);
  }
  const now = new Date();
  const startsAt = parsed.data.effectiveFrom ? new Date(parsed.data.effectiveFrom) : now;
  if (startsAt.getTime() < now.getTime() - 60_000) return apiFailure("PAST_DATE", "PAST_DATE", 400);
  const scheduled = startsAt.getTime() > now.getTime() + 60_000;

  await ensureAiCommerceProducts();
  const product = await prisma.aIProduct.findUnique({
    where: { sku },
    include: { prices: { where: { active: true }, orderBy: { version: "desc" } } },
  });
  if (!product) return apiFailure("PRODUCT_MISSING", "PRODUCT_MISSING", 409);
  const already = product.prices.find(
    (p) => p.reference === xref.offerId && p.priceInCents === xref.tablePriceCents && p.source === "ADMIN_CONFIRMED"
  );
  if (already) return apiFailure("ALREADY_APPLIED", "ALREADY_APPLIED", 409);

  const created = await prisma.$transaction(async (tx) => {
    // Vigência imediata encerra a versão atual; agendada deixa a atual valendo até startsAt
    // (o resolvedor só considera versões com startsAt <= agora).
    for (const p of product.prices) {
      if (p.startsAt.getTime() > now.getTime()) {
        // Agendamento anterior é substituído pelo novo.
        await tx.aIProductPrice.update({ where: { id: p.id }, data: { active: false, endsAt: now } });
      } else {
        await tx.aIProductPrice.update({ where: { id: p.id }, data: scheduled ? { endsAt: startsAt } : { active: false, endsAt: now } });
      }
    }
    const latest = await tx.aIProductPrice.findFirst({ where: { productId: product.id }, orderBy: { version: "desc" } });
    const row = await tx.aIProductPrice.create({
      data: {
        productId: product.id,
        priceInCents: xref.tablePriceCents!,
        currency: "BRL",
        version: (latest?.version ?? 0) + 1,
        active: true,
        startsAt,
        source: "ADMIN_CONFIRMED",
        reference: xref.offerId,
        billingType: xref.tableTerms!.billingType,
        usageLimit: xref.tableTerms!.usageLimit,
        actorId: user.id,
      },
    });
    if (!scheduled) {
      await tx.aIProduct.update({
        where: { id: product.id },
        data: { billingType: xref.tableTerms!.billingType, usageLimit: xref.tableTerms!.usageLimit, pricesConfirmedAt: now },
      });
    }
    return row;
  });

  const evidence = {
    offerId: xref.offerId,
    from: { priceCents: xref.currentPriceCents, ...xref.currentTerms },
    to: { priceCents: xref.tablePriceCents, ...xref.tableTerms },
    startsAt: startsAt.toISOString(),
    priceVersionId: created.id,
  };
  const profile = skuProfile(sku);
  try {
    if (!profile) throw new Error("SKU_PROFILE_MISSING");
    const reg = await prisma.monetizationSku.upsert({
      where: { sku },
      update: {},
      create: { sku, lifecycle: profile.defaultLifecycle, executor: profile.executor },
    });
    await prisma.monetizationSkuEvent.create({
      data: { skuId: reg.id, actorId: user.id, action: "TABLE_PRICE_APPLIED", reason: parsed.data.reason, evidence },
    });
  } catch (e) {
    if (!isMissingTable(e)) throw e;
  }
  await writeAuditLog({
    actorId: user.id,
    action: "UPDATE",
    module: "monetization",
    resource: "AIProductPrice",
    resourceId: created.id,
    entityAfter: evidence,
  }).catch(() => undefined);

  return apiSuccess({ price: created, scheduled, evidence }, 201);
}

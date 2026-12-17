import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth/require-auth";
import { grantFreeBetaEntitlement } from "@/lib/ai-commerce/entitlement-service";
import { grantFromPlanOrFreeQuota } from "@/lib/ai-commerce/plan-access";
import { startOrGetExecution } from "@/lib/ai-commerce/execution-service";
import { enforceAiCommerceRateLimit, handleAiCommerceError } from "@/lib/ai-commerce/http";
import { isAiCommerceSku, isAiMonetizationFree, isAiToolSku } from "@/lib/ai-commerce/flags";
import { AI_TOOL_GLOBAL_HOURLY_LIMIT, AI_TOOL_RATE_WINDOW_MS, aiToolHourlyLimit } from "@/lib/ai-commerce/rate-policy";
import { prisma } from "@/lib/prisma";
import { AIEntitlementStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { user, error } = await requireAuth();
  if (error) return error;
  const url = new URL(request.url);
  const sku = url.searchParams.get("sku") ?? undefined;
  const petId = url.searchParams.get("petId") ?? undefined;
  const take = Math.min(20, Math.max(1, Number(url.searchParams.get("take") ?? 8) || 8));
  const where: {
    userId: string;
    status: "COMPLETED";
    entitlement?: { sku: string };
    petId?: string;
  } = { userId: user!.id, status: "COMPLETED" };
  if (sku && isAiCommerceSku(sku)) where.entitlement = { sku };
  if (petId) where.petId = petId;
  const rows = await prisma.aIExecution.findMany({
    where,
    orderBy: { completedAt: "desc" },
    take,
    select: {
      id: true,
      capabilityId: true,
      completedAt: true,
      structuredOutput: true,
      pet: { select: { id: true, name: true } },
      entitlement: { select: { sku: true } },
    },
  });
  return apiSuccess({
    executions: rows.map((row) => {
      const out = (row.structuredOutput ?? {}) as Record<string, unknown>;
      return {
        id: row.id,
        sku: row.entitlement.sku,
        capabilityId: row.capabilityId,
        petId: row.pet.id,
        petName: row.pet.name,
        completedAt: row.completedAt,
        summary: String(out.summary ?? out.clinicalOverview ?? "").slice(0, 220),
      };
    }),
  });
}

const bodySchema = z.object({
  entitlementId: z.string().min(1).optional(),
  sku: z.string().optional(),
  petId: z.string().optional(),
});

export async function POST(request: Request) {
  const { user, error } = await requireAuth();
  if (error) {
    return apiFailure("AUTH_REQUIRED", "Entre na sua conta para usar esta ferramenta.", 401);
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return apiFailure("VALIDATION", "Dados inválidos.", 400);

  const sku = parsed.data.sku;
  const globalLimited = await enforceAiCommerceRateLimit(
    `ai-exec-global:${user!.id}`,
    AI_TOOL_GLOBAL_HOURLY_LIMIT,
    AI_TOOL_RATE_WINDOW_MS
  );
  if (globalLimited) return globalLimited;
  if (sku && isAiCommerceSku(sku)) {
    const toolLimited = await enforceAiCommerceRateLimit(
      `ai-exec-tool:${user!.id}:${sku}`,
      aiToolHourlyLimit(sku),
      AI_TOOL_RATE_WINDOW_MS
    );
    if (toolLimited) return toolLimited;
  }

  try {
    let entitlementId = parsed.data.entitlementId;
    if (!entitlementId) {
      if (!sku || !isAiToolSku(sku) || !parsed.data.petId) {
        return apiFailure("VALIDATION", "Selecione um pet antes de continuar.", 400);
      }
      if (isAiMonetizationFree()) {
        const granted = await grantFreeBetaEntitlement({
          userId: user!.id,
          petId: parsed.data.petId,
          sku,
        });
        entitlementId = granted.id;
      } else {
        const usableStatuses: AIEntitlementStatus[] = ["AVAILABLE", "ACTIVE", "IN_USE", "RESERVED"];
        const usable = {
          userId: user!.id,
          sku,
          petId: parsed.data.petId,
          status: { in: usableStatuses },
        };
        let found = await prisma.aIEntitlement.findFirst({
          where: usable,
          orderBy: { purchasedAt: "asc" },
        });
        if (!found) {
          const { reconcilePaidPlatformOrders } = await import("@/lib/commerce/fulfill-approved-order");
          await reconcilePaidPlatformOrders({ userId: user!.id, sku, limit: 10 }).catch(() => undefined);
          found = await prisma.aIEntitlement.findFirst({
            where: usable,
            orderBy: { purchasedAt: "asc" },
          });
        }
        if (!found) {
          // Plano EccoPet AI com saldo ou um dos usos grátis do mês.
          found = await grantFromPlanOrFreeQuota({ userId: user!.id, petId: parsed.data.petId, sku });
        }
        if (!found) {
          return apiFailure(
            "ENTITLEMENT_UNAVAILABLE",
            "Seus usos grátis deste mês acabaram. Assine o Plano EccoPet AI ou compre esta ferramenta avulsa.",
            409
          );
        }
        entitlementId = found.id;
      }
    }
    const { execution, entitlement } = await startOrGetExecution({
      userId: user!.id,
      entitlementId,
    });
    return apiSuccess({
      executionId: execution.id,
      entitlementId: entitlement.id,
      status: execution.status,
    });
  } catch (e) {
    return handleAiCommerceError(e);
  }
}

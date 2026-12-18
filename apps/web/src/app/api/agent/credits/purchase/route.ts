import { z } from "zod";
import { apiFailure } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth/guards";
import { agentOfferRows } from "@/lib/agent/offers";
import { checkSkuSellable } from "@/lib/monetization/gate";
import { writeAiAuditLog } from "@/lib/ai/ai-audit";

export const dynamic = "force-dynamic";

const schema = z.object({ sku: z.string().max(20) });

/**
 * Compra de créditos/assinatura do agente. Passa pelo gate único de venda:
 * enquanto a oferta não estiver ACTIVE (homologada e aprovada pelo Admin),
 * nada é cobrado.
 */
export async function POST(request: Request) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return apiFailure("VALIDATION", "Oferta inválida.", 400);
  const offer = agentOfferRows().find((o) => o.id === parsed.data.sku);
  if (!offer) return apiFailure("SKU_UNKNOWN", "Oferta não encontrada.", 404);

  const gate = await checkSkuSellable(offer.id);
  await writeAiAuditLog({
    userId: user.id,
    role: user.role,
    module: "agent",
    action: "credits:purchase_attempt",
    entityType: "MonetizationSku",
    entityId: offer.id,
    decision: gate.sellable ? "ALLOW" : "DENY",
    metadata: { lifecycle: gate.lifecycle },
  });
  if (!gate.sellable) {
    return apiFailure("NOT_SELLABLE", "Esta oferta ainda não está liberada para venda.", 409);
  }
  // Oferta ativa, mas o checkout de créditos ainda não foi homologado: não cobra.
  return apiFailure("CHECKOUT_PENDING", "A compra desta oferta ainda não está disponível.", 501);
}

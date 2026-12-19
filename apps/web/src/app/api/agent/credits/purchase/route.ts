import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth/guards";
import { agentOfferRows } from "@/lib/agent/offers";
import { checkSkuSellable } from "@/lib/monetization/gate";
import { writeAiAuditLog } from "@/lib/ai/ai-audit";
import { AgentCheckoutError, createAgentCreditOrder } from "@/lib/agent/credit-checkout";
import { CheckoutDisabledError } from "@/lib/commerce/checkout-flags";

export const dynamic = "force-dynamic";

const schema = z.object({ sku: z.string().max(20) });

/**
 * Compra de créditos do agente. Passa pelo gate único de venda: enquanto a
 * oferta não estiver ACTIVE (homologada e aprovada pelo Admin), nada é cobrado.
 * Pacote CRD liberado → cria o pedido; o pagamento segue no checkout Mercado Pago.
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
  if (!gate.sellable) return apiFailure("NOT_SELLABLE", "Esta oferta ainda não está liberada para venda.", 409);
  // Assinaturas AI (SUB) seguem pela página de planos.
  if (offer.family !== "CRD") return apiFailure("CHECKOUT_PENDING", "Assine pela página de planos.", 501);

  try {
    const idempotencyKey = request.headers.get("Idempotency-Key")?.slice(0, 80) ?? null;
    const order = await createAgentCreditOrder({ userId: user.id, sku: offer.id, idempotencyKey });
    return apiSuccess(order);
  } catch (e) {
    if (e instanceof AgentCheckoutError) return apiFailure(e.code, e.message, e.status);
    if (e instanceof CheckoutDisabledError) return apiFailure("CHECKOUT_DISABLED", "Checkout temporariamente desligado.", 409);
    return apiFailure("ERROR", "Não foi possível iniciar a compra.", 500);
  }
}

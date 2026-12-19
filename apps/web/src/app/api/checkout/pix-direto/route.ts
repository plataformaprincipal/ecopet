import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth/require-auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { manualPixConfig } from "@/lib/payments/manual-pix-config";
import { createManualPixCharge, ManualPixError } from "@/lib/payments/manual-pix";

export const dynamic = "force-dynamic";

/** GET — o Pix direto está disponível? (nunca expõe nada além do que o cliente verá ao pagar) */
export async function GET() {
  const cfg = manualPixConfig();
  return apiSuccess({ enabled: cfg.enabled, bank: cfg.enabled ? cfg.bank : null });
}

const schema = z.object({ orderId: z.string().min(1).max(64) });

/** POST — gera a cobrança Pix direto (chave + QR + copia e cola) do pedido do cliente. */
export async function POST(request: Request) {
  const { user, error } = await requireAuth();
  if (error) return error;
  if (!checkRateLimit(`pix-direto:${user!.id}`, 10, 60_000)) {
    return apiFailure("RATE_LIMIT", "Muitas tentativas. Aguarde um momento.", 429);
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiFailure("VALIDATION", "Pedido inválido.", 400);
  try {
    const charge = await createManualPixCharge({ orderId: parsed.data.orderId, userId: user!.id });
    return apiSuccess({ charge }, 201);
  } catch (e) {
    if (e instanceof ManualPixError) {
      const messages: Record<string, string> = {
        PIX_DIRECT_DISABLED: "Pix direto indisponível no momento.",
        ORDER_NOT_FOUND: "Pedido não encontrado.",
        ORDER_NOT_PAYABLE: "Este pedido não está aguardando pagamento.",
        ORDER_ALREADY_PAID: "Este pedido já foi pago.",
        INVALID_AMOUNT: "Valor do pedido inválido.",
      };
      return apiFailure(e.code, messages[e.code] ?? "Não foi possível gerar o Pix.", e.status);
    }
    console.error("[pix-direto]", e instanceof Error ? e.message : e);
    return apiFailure("INTERNAL", "Não foi possível gerar o Pix.", 500);
  }
}

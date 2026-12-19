import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAdminPermission } from "@/lib/admin/erp/access";
import { confirmManualPix, ManualPixError, rejectManualPix } from "@/lib/payments/manual-pix";

export const dynamic = "force-dynamic";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("confirm"), reference: z.string().min(6).max(80), receivedAmount: z.number().positive() }),
  z.object({ action: z.literal("reject"), reason: z.string().min(3).max(300) }),
]);

const MESSAGES: Record<string, string> = {
  REFERENCE_REQUIRED: "Informe o identificador do Pix (E2E) do extrato ou comprovante.",
  PAYMENT_NOT_FOUND: "Cobrança Pix direto não encontrada.",
  ALREADY_CONFIRMED: "Este Pix já foi confirmado.",
  PAYMENT_NOT_PENDING: "Esta cobrança não está aguardando confirmação.",
  AMOUNT_MISMATCH: "O valor recebido não bate com o valor do pedido.",
  REFERENCE_ALREADY_USED: "Este identificador já foi usado em outro pedido.",
  CONFIRMATION_NOT_APPLIED: "A confirmação não foi aplicada (pedido cancelado ou já processado).",
  REASON_REQUIRED: "Informe o motivo.",
};

type Ctx = { params: Promise<{ paymentId: string }> };

/** POST — confirmar recebimento (libera o pedido) ou recusar (cancela e libera estoque). */
export async function POST(request: Request, context: Ctx) {
  const { user, error } = await requireAdminPermission("financeiro", "approve", "/api/admin/financeiro/pix-direto");
  if (error) return error;
  const { paymentId } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiFailure("VALIDATION", "Dados inválidos.", 400);
  try {
    const result =
      parsed.data.action === "confirm"
        ? await confirmManualPix({
            paymentId,
            adminId: user!.id,
            reference: parsed.data.reference,
            receivedAmount: parsed.data.receivedAmount,
          })
        : await rejectManualPix({ paymentId, adminId: user!.id, reason: parsed.data.reason });
    return apiSuccess(result);
  } catch (e) {
    if (e instanceof ManualPixError) return apiFailure(e.code, MESSAGES[e.code] ?? e.code, e.status);
    console.error("[admin:pix-direto]", e instanceof Error ? e.message : e);
    return apiFailure("INTERNAL", "Não foi possível concluir.", 500);
  }
}

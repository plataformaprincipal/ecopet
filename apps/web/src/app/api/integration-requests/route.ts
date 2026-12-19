import { notifyOwner } from "@/lib/alerts/owner-alerts";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth/require-auth";
import { integrationRequestSchema, integrationTicket } from "@/lib/integration-request";
import { handleChatRouteError } from "@/lib/messages/api-handler";
import { createSupportTicket } from "@/lib/messages/support";
import { checkRateLimit } from "@/lib/rate-limit";

/** "Quero integrar meu sistema": abre um chamado para a equipe orçar. Não cobra nada. */
export async function POST(request: Request) {
  const { user, error } = await requireAuth();
  if (error) return error;
  if (!checkRateLimit(`integration-request:${user!.id}`, 5, 3_600_000)) return apiFailure("RATE_LIMIT", "Muitos pedidos. Tente mais tarde.", 429);
  const parsed = integrationRequestSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return apiFailure("VALIDATION", "Confira os campos e tente de novo.", 400);
  try {
    const content = integrationTicket(parsed.data);
    const ticket = await createSupportTicket({ userId: user!.id, ...content, category: user!.role === "PARTNER" ? "PARTNER" : "TECHNICAL" });
    await notifyOwner({
      severity: "P2",
      title: "Novo pedido de integração",
      message: content.subject,
      dedupeKey: `integration-request:${ticket.id}`,
      actionPath: "/dashboard/admin/support",
    }).catch(() => undefined);
    return apiSuccess({ ticketId: ticket.id }, 201);
  } catch (e) {
    return handleChatRouteError(e);
  }
}

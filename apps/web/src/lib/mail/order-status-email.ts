import "server-only";

import { EmailStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getAppUrl } from "@/lib/mail/config";
import { sendPlatformEmail } from "@/lib/email/provider";
import { getUserEmailLocale } from "@/lib/email/templates";
import type { TransactionalEmailEvent } from "@/lib/mail/transactional";
import {
  isFinancialOrderEmail,
  orderEmailKindForStatus,
  renderOrderStatusEmail,
  type OrderEmailKind,
} from "@/lib/email/templates/order-status";

const EVENT_BY_KIND: Record<OrderEmailKind, TransactionalEmailEvent> = {
  PAYMENT_APPROVED: "ORDER_CONFIRMED",
  PAYMENT_FAILED: "PAYMENT_FAILED",
  ACCEPTED: "ORDER_CONFIRMED",
  PREPARING: "ORDER_CONFIRMED",
  READY_FOR_PICKUP: "ORDER_CONFIRMED",
  SHIPPED: "ORDER_SHIPPED",
  OUT_FOR_DELIVERY: "ORDER_SHIPPED",
  DELIVERED: "ORDER_DELIVERED",
  COMPLETED: "ORDER_COMPLETED",
  CANCELLED: "ORDER_CANCELLED",
  REFUNDED: "ORDER_REFUNDED",
  PARTIALLY_REFUNDED: "ORDER_REFUNDED",
};

/**
 * Envia ao cliente o e-mail da etapa atual do pedido.
 *
 * - Idempotente: o mesmo assunto para o mesmo destinatário não é reenviado
 *   (webhook repetido, polling e ação manual não geram e-mails duplicados).
 *   Reembolsos parciais incluem o valor no assunto, então cada um é enviado.
 * - Nunca lança: e-mail falhando não pode reverter pagamento nem status.
 */
export async function sendOrderStatusEmail(params: {
  orderId: string;
  /** Status do pedido (OrderStatus) ou um tipo explícito de e-mail. */
  status?: string;
  kind?: OrderEmailKind;
  refundAmount?: number | null;
  trackingCode?: string | null;
  reason?: string | null;
  wasPaid?: boolean;
}): Promise<{ sent: boolean; skipped?: string }> {
  try {
    const kind = params.kind ?? (params.status ? orderEmailKindForStatus(params.status) : null);
    if (!kind) return { sent: false, skipped: "NO_EMAIL_FOR_STATUS" };

    const order = await prisma.order.findUnique({
      where: { id: params.orderId },
      select: {
        id: true,
        orderNumber: true,
        total: true,
        user: {
          select: {
            email: true,
            name: true,
            preferences: true,
            notificationPreference: { select: { orderUpdates: true } },
          },
        },
      },
    });
    const user = order?.user;
    if (!order || !user?.email) return { sent: false, skipped: "NO_RECIPIENT" };

    if (!isFinancialOrderEmail(kind) && user.notificationPreference?.orderUpdates === false) {
      return { sent: false, skipped: "OPTED_OUT" };
    }

    const appUrl = getAppUrl().replace(/\/$/, "");
    const orderUrl =
      kind === "PAYMENT_FAILED"
        ? `${appUrl}/checkout`
        : `${appUrl}/dashboard/client/orders/${order.id}`;

    const tpl = renderOrderStatusEmail({
      kind,
      locale: getUserEmailLocale(user.preferences),
      appUrl,
      name: user.name?.split(" ")[0] || "tutor(a)",
      orderNumber: order.orderNumber,
      orderUrl,
      total: Number(order.total),
      refundAmount: params.refundAmount ?? null,
      trackingCode: params.trackingCode ?? null,
      reason: params.reason ?? null,
      wasPaid: params.wasPaid,
    });

    const subject =
      kind === "PARTIALLY_REFUNDED" && params.refundAmount != null
        ? `${tpl.subject} (${params.refundAmount.toFixed(2)})`
        : tpl.subject;

    const already = await prisma.emailLog
      .findFirst({
        where: { recipient: user.email, subject, status: EmailStatus.SENT },
        select: { id: true },
      })
      .catch(() => null);
    if (already) return { sent: false, skipped: "ALREADY_SENT" };

    const res = await sendPlatformEmail({
      event: EVENT_BY_KIND[kind],
      to: user.email,
      subject,
      html: tpl.html,
      text: tpl.text,
    });
    return { sent: Boolean(res.sent) };
  } catch {
    return { sent: false, skipped: "ERROR" };
  }
}

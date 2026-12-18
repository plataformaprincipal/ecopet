import "server-only";

import { OrderStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { notifyOwner } from "@/lib/alerts/owner-alerts";

/** Pagamento parado em PROCESSING por mais que isso é considerado travado. */
export const STUCK_PROCESSING_MINUTES = 30;
/** Ignora pagamentos muito antigos (já tratados ou abandonados). */
const LOOKBACK_DAYS = 7;

export type StuckPaymentsReport = {
  processing: Array<{ paymentId: string; orderNumber: number; amount: number; minutes: number }>;
  approvedNotPaid: Array<{ paymentId: string; orderNumber: number; amount: number; orderStatus: string }>;
  alerted: boolean;
};

const ORDER_PAID_OR_LATER: OrderStatus[] = [
  OrderStatus.PAID,
  OrderStatus.CONFIRMED,
  OrderStatus.PREPARING,
  OrderStatus.PROCESSING,
  OrderStatus.READY_PICKUP,
  OrderStatus.READY_FOR_PICKUP,
  OrderStatus.SHIPPED,
  OrderStatus.OUT_FOR_DELIVERY,
  OrderStatus.DELIVERED,
  OrderStatus.COMPLETED,
  OrderStatus.PICKED_UP,
  OrderStatus.REFUNDED,
  OrderStatus.PARTIALLY_REFUNDED,
];

/**
 * Procura pagamentos que precisam de atenção humana e avisa o dono:
 * 1. Payment em PROCESSING há mais de 30 minutos.
 * 2. Payment APPROVED cujo pedido ainda não saiu de pendente (pago sem confirmação).
 */
export async function checkStuckPayments(now = new Date()): Promise<StuckPaymentsReport> {
  const stuckBefore = new Date(now.getTime() - STUCK_PROCESSING_MINUTES * 60_000);
  const since = new Date(now.getTime() - LOOKBACK_DAYS * 86_400_000);

  const [processing, approved] = await Promise.all([
    prisma.payment.findMany({
      where: { status: "PROCESSING", updatedAt: { lt: stuckBefore }, createdAt: { gte: since } },
      select: { id: true, amount: true, updatedAt: true, order: { select: { orderNumber: true } } },
      orderBy: { updatedAt: "asc" },
      take: 50,
    }),
    prisma.payment.findMany({
      where: {
        status: "APPROVED",
        updatedAt: { lt: stuckBefore },
        createdAt: { gte: since },
        order: { status: { notIn: [...ORDER_PAID_OR_LATER, OrderStatus.CANCELLED] } },
      },
      select: { id: true, amount: true, order: { select: { orderNumber: true, status: true } } },
      take: 50,
    }),
  ]);

  const report: StuckPaymentsReport = {
    processing: processing.map((p) => ({
      paymentId: p.id,
      orderNumber: p.order.orderNumber,
      amount: p.amount,
      minutes: Math.round((now.getTime() - p.updatedAt.getTime()) / 60_000),
    })),
    approvedNotPaid: approved.map((p) => ({
      paymentId: p.id,
      orderNumber: p.order.orderNumber,
      amount: p.amount,
      orderStatus: p.order.status,
    })),
    alerted: false,
  };

  const lines = formatStuckPaymentLines(report);
  if (lines.length) {
    const res = await notifyOwner({
      severity: report.approvedNotPaid.length ? "P0" : "P1",
      title: `${lines.length} pagamento(s) precisando de atenção`,
      message: lines.join("\n"),
      dedupeKey: `stuck-payments:${report.processing.map((p) => p.paymentId).concat(report.approvedNotPaid.map((p) => p.paymentId)).sort().join(",").slice(0, 120)}`,
      actionPath: "/admin/mercado-pago/orders",
    });
    report.alerted = res.sent;
  }
  return report;
}

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function formatStuckPaymentLines(report: Pick<StuckPaymentsReport, "processing" | "approvedNotPaid">): string[] {
  return [
    ...report.approvedNotPaid.map(
      (p) => `• Pedido #${p.orderNumber} (${brl(p.amount)}): pago no Mercado Pago, mas o pedido segue ${p.orderStatus}.`
    ),
    ...report.processing.map(
      (p) => `• Pedido #${p.orderNumber} (${brl(p.amount)}): pagamento em processamento há ${p.minutes} min.`
    ),
  ];
}

import "server-only";

import QRCode from "qrcode";
import { OrderStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit-log";
import { applyInternalPaymentStatus } from "@/lib/mercado-pago/apply-payment-status";
import { buildPixBrCode } from "./pix-brcode";
import { MANUAL_PIX_PROVIDER, manualPixConfig, manualPixTxid } from "./manual-pix-config";

export class ManualPixError extends Error {
  constructor(
    public code: string,
    public status = 400
  ) {
    super(code);
  }
}

export type ManualPixCharge = {
  paymentId: string;
  orderId: string;
  orderNumber: number;
  amount: number;
  txid: string;
  key: string;
  keyType: string;
  holder: string;
  bank: string;
  brCode: string;
  qrDataUrl: string;
  status: string;
};

type PaymentMeta = { manualPix?: boolean; txid?: string; brCode?: string; [k: string]: unknown };

async function toCharge(
  payment: { id: string; amount: number; status: string; metadata: Prisma.JsonValue },
  order: { id: string; orderNumber: number }
): Promise<ManualPixCharge> {
  const cfg = manualPixConfig();
  const meta = (payment.metadata as PaymentMeta | null) ?? {};
  const txid = meta.txid ?? manualPixTxid(order.orderNumber, payment.id);
  const brCode =
    meta.brCode ??
    buildPixBrCode({ key: cfg.key, merchantName: cfg.holder, merchantCity: cfg.city, amount: payment.amount, txid });
  const qrDataUrl = await QRCode.toDataURL(brCode, { margin: 1, width: 320, errorCorrectionLevel: "M" });
  return {
    paymentId: payment.id,
    orderId: order.id,
    orderNumber: order.orderNumber,
    amount: payment.amount,
    txid,
    key: cfg.key,
    keyType: cfg.keyType,
    holder: cfg.holder,
    bank: cfg.bank,
    brCode,
    qrDataUrl,
    status: payment.status,
  };
}

/**
 * Gera (ou reaproveita) a cobrança Pix direto do pedido do próprio cliente.
 * O valor vem sempre do pedido no servidor. Nada é marcado como pago aqui.
 */
export async function createManualPixCharge(params: { orderId: string; userId: string }): Promise<ManualPixCharge> {
  const cfg = manualPixConfig();
  if (!cfg.enabled) throw new ManualPixError("PIX_DIRECT_DISABLED", 503);

  const order = await prisma.order.findUnique({
    where: { id: params.orderId },
    select: { id: true, userId: true, partnerId: true, orderNumber: true, status: true, total: true },
  });
  if (!order || order.userId !== params.userId) throw new ManualPixError("ORDER_NOT_FOUND", 404);
  if (order.status !== OrderStatus.PENDING) throw new ManualPixError("ORDER_NOT_PAYABLE", 409);
  const amount = Math.round(Number(order.total) * 100) / 100;
  if (!(amount > 0)) throw new ManualPixError("INVALID_AMOUNT", 400);

  const approved = await prisma.payment.findFirst({
    where: { orderId: order.id, status: "APPROVED" },
    select: { id: true },
  });
  if (approved) throw new ManualPixError("ORDER_ALREADY_PAID", 409);

  const existing = await prisma.payment.findFirst({
    where: { orderId: order.id, provider: MANUAL_PIX_PROVIDER, status: { in: ["PENDING", "IN_PROCESS"] } },
    orderBy: { createdAt: "desc" },
    select: { id: true, amount: true, status: true, metadata: true },
  });
  if (existing && Math.abs(existing.amount - amount) < 0.005) {
    return toCharge(existing, order);
  }

  const created = await prisma.payment.create({
    data: {
      orderId: order.id,
      userId: order.userId,
      partnerId: order.partnerId,
      provider: MANUAL_PIX_PROVIDER,
      environment: process.env.VERCEL_ENV === "production" ? "production" : "test",
      paymentMethod: "pix",
      paymentType: "bank_transfer",
      amount,
      status: "PENDING",
      statusDetail: "Aguardando confirmação do Pix pelo Admin",
      externalReference: order.id,
      idempotencyKey: `pix-direto:${order.id}:${Math.round(amount * 100)}`,
    },
    select: { id: true, amount: true, status: true, metadata: true },
  });
  const txid = manualPixTxid(order.orderNumber, created.id);
  const brCode = buildPixBrCode({ key: cfg.key, merchantName: cfg.holder, merchantCity: cfg.city, amount, txid });
  const updated = await prisma.payment.update({
    where: { id: created.id },
    data: {
      metadata: { manualPix: true, txid, brCode, keyType: cfg.keyType, bank: cfg.bank } as Prisma.InputJsonValue,
      events: {
        create: {
          orderId: order.id,
          provider: MANUAL_PIX_PROVIDER,
          eventType: "pix_direct:created",
          status: "PENDING",
          message: `txid=${txid}`,
        },
      },
    },
    select: { id: true, amount: true, status: true, metadata: true },
  });

  void import("@/lib/alerts/owner-alerts")
    .then(({ notifyOwner }) =>
      notifyOwner({
        severity: "P2",
        title: `Pix direto aguardando confirmação: pedido #${order.orderNumber}`,
        message: `Valor ${amount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}, identificador ${txid}. Confira o extrato e confirme no Admin.`,
        dedupeKey: `pix-direto:${updated.id}`,
        actionPath: "/admin/financeiro/pix-direto",
      })
    )
    .catch(() => undefined);

  return toCharge(updated, order);
}

export async function listManualPixPayments(status: "PENDING" | "ALL" = "PENDING") {
  const rows = await prisma.payment.findMany({
    where: { provider: MANUAL_PIX_PROVIDER, ...(status === "PENDING" ? { status: { in: ["PENDING", "IN_PROCESS"] } } : {}) },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      amount: true,
      status: true,
      statusDetail: true,
      metadata: true,
      createdAt: true,
      approvedAt: true,
      cancelledAt: true,
      providerPaymentId: true,
      order: {
        select: {
          id: true,
          orderNumber: true,
          status: true,
          total: true,
          user: { select: { name: true, email: true } },
        },
      },
    },
  });
  return rows.map((r) => {
    const meta = (r.metadata as PaymentMeta | null) ?? {};
    return {
      id: r.id,
      amount: r.amount,
      status: r.status,
      statusDetail: r.statusDetail,
      txid: meta.txid ?? null,
      createdAt: r.createdAt.toISOString(),
      approvedAt: r.approvedAt?.toISOString() ?? null,
      cancelledAt: r.cancelledAt?.toISOString() ?? null,
      reference: r.providerPaymentId,
      order: {
        id: r.order.id,
        orderNumber: r.order.orderNumber,
        status: r.order.status,
        total: Number(r.order.total),
        customerName: r.order.user?.name ?? null,
        customerEmail: r.order.user?.email ?? null,
      },
    };
  });
}

/**
 * Admin confirma que o Pix caiu na conta. Exige o identificador da transação
 * (E2E do comprovante/extrato) e o valor recebido, que precisa bater com o pedido.
 */
export async function confirmManualPix(params: {
  paymentId: string;
  adminId: string;
  reference: string;
  receivedAmount: number;
}) {
  const reference = params.reference.trim();
  if (reference.length < 6 || reference.length > 80) throw new ManualPixError("REFERENCE_REQUIRED", 400);
  const payment = await prisma.payment.findUnique({
    where: { id: params.paymentId },
    select: { id: true, provider: true, status: true, amount: true, orderId: true },
  });
  if (!payment || payment.provider !== MANUAL_PIX_PROVIDER) throw new ManualPixError("PAYMENT_NOT_FOUND", 404);
  if (payment.status === "APPROVED") throw new ManualPixError("ALREADY_CONFIRMED", 409);
  if (payment.status !== "PENDING" && payment.status !== "IN_PROCESS") throw new ManualPixError("PAYMENT_NOT_PENDING", 409);
  if (Math.abs(params.receivedAmount - payment.amount) > 0.01) throw new ManualPixError("AMOUNT_MISMATCH", 409);

  const dup = await prisma.payment.findFirst({
    where: { provider: MANUAL_PIX_PROVIDER, providerPaymentId: `pix:${reference}`, id: { not: payment.id } },
    select: { id: true },
  });
  if (dup) throw new ManualPixError("REFERENCE_ALREADY_USED", 409);

  const result = await applyInternalPaymentStatus({
    paymentId: payment.id,
    internalStatus: "APPROVED",
    statusDetail: `Pix direto confirmado pelo Admin (${reference})`,
    providerPaymentId: `pix:${reference}`,
    source: "admin_manual",
    eventId: reference,
    receivedAmount: params.receivedAmount,
  });
  await writeAuditLog({
    actorId: params.adminId,
    action: "UPDATE",
    module: "financeiro",
    resource: "Payment",
    resourceId: payment.id,
    observation: result.changed ? "Pix direto confirmado" : "Confirmação de Pix direto sem efeito",
    entityAfter: { reference, receivedAmount: params.receivedAmount, orderId: payment.orderId },
  }).catch(() => undefined);
  if (!result.changed) throw new ManualPixError("CONFIRMATION_NOT_APPLIED", 409);
  return { confirmed: true };
}

/** Admin informa que o Pix não chegou: cancela a cobrança e o pedido (estoque liberado). */
export async function rejectManualPix(params: { paymentId: string; adminId: string; reason: string }) {
  const reason = params.reason.trim();
  if (reason.length < 3) throw new ManualPixError("REASON_REQUIRED", 400);
  const payment = await prisma.payment.findUnique({
    where: { id: params.paymentId },
    select: { id: true, provider: true, status: true, orderId: true },
  });
  if (!payment || payment.provider !== MANUAL_PIX_PROVIDER) throw new ManualPixError("PAYMENT_NOT_FOUND", 404);
  if (payment.status !== "PENDING" && payment.status !== "IN_PROCESS") throw new ManualPixError("PAYMENT_NOT_PENDING", 409);
  const result = await applyInternalPaymentStatus({
    paymentId: payment.id,
    internalStatus: "CANCELLED",
    statusDetail: `Pix direto não identificado: ${reason.slice(0, 160)}`,
    source: "admin_manual",
  });
  await writeAuditLog({
    actorId: params.adminId,
    action: "UPDATE",
    module: "financeiro",
    resource: "Payment",
    resourceId: payment.id,
    observation: "Pix direto recusado pelo Admin",
    entityAfter: { reason, orderId: payment.orderId },
  }).catch(() => undefined);
  return { rejected: result.changed };
}

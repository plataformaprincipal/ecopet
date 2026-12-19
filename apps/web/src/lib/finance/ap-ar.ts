import "server-only";

import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit-log";
import { ApArError } from "@/lib/finance/ap-ar-errors";
import { assertPeriodOpen } from "@/lib/finance/dre";

/**
 * ERP 2: contas a pagar e a receber.
 *
 * Regras (pedido do dono, 18/dez/2026):
 * - Tudo persiste no banco e cada ação grava AuditLog com antes/depois.
 * - Valores em centavos (amountCents). A coluna legada `amount` (Float) é mantida em sincronia.
 * - Nada é alterado em silêncio: o valor não é editável depois de lançado. Conta em aberto
 *   pode ser cancelada (sem movimento de dinheiro); conta baixada só sai por estorno, que cria
 *   um lançamento reverso com valor negativo ligado ao original (reversalOfId).
 */

export type ApArKind = "PAYABLE" | "RECEIVABLE";

export const AP_AR_STATUS = {
  OPEN: "OPEN",
  PAID: "PAID",
  RECEIVED: "RECEIVED",
  CANCELED: "CANCELED",
  REVERSED: "REVERSED",
  REVERSAL: "REVERSAL",
} as const;

export const AP_AR_CATEGORIES = {
  PAYABLE: [
    "INFRAESTRUTURA_TI",
    "IA_E_APIS",
    "MARKETING",
    "PESSOAL",
    "SERVICOS_PROFISSIONAIS",
    "IMPOSTOS",
    "TARIFAS_PAGAMENTO",
    "REPASSE_PARCEIRO",
    "ESTORNO_CLIENTE",
    "OUTROS",
  ],
  RECEIVABLE: ["COMISSAO", "VENDA_PROPRIA", "ASSINATURA", "PUBLICIDADE", "REEMBOLSO", "OUTROS"],
} as const;

export { ApArError };

export type ApArCreateInput = {
  kind: ApArKind;
  description: string;
  amountCents: number;
  dueDate: Date;
  competenceDate?: Date | null;
  category?: string | null;
  costCenterId?: string | null;
  counterparty?: string | null;
  documentRef?: string | null;
  attachmentUrl?: string | null;
  notes?: string | null;
};

/** Os dois modelos têm as mesmas colunas, exceto vendorRef/payerRef, que só a criação toca. */
function delegate(kind: ApArKind) {
  return (kind === "PAYABLE" ? prisma.payable : prisma.receivable) as unknown as typeof prisma.payable;
}

function settledStatus(kind: ApArKind) {
  return kind === "PAYABLE" ? AP_AR_STATUS.PAID : AP_AR_STATUS.RECEIVED;
}

function resource(kind: ApArKind) {
  return kind === "PAYABLE" ? "payable" : "receivable";
}

export function validateCreate(input: ApArCreateInput) {
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) throw new ApArError("INVALID_AMOUNT");
  if (input.amountCents > 100_000_000_00) throw new ApArError("AMOUNT_TOO_LARGE");
  if (!input.description || input.description.trim().length < 3) throw new ApArError("INVALID_DESCRIPTION");
  if (Number.isNaN(input.dueDate.getTime())) throw new ApArError("INVALID_DUE_DATE");
  const cats = AP_AR_CATEGORIES[input.kind] as readonly string[];
  if (input.category && !cats.includes(input.category)) throw new ApArError("INVALID_CATEGORY");
}

export async function createApAr(input: ApArCreateInput, actorId: string) {
  validateCreate(input);
  await assertPeriodOpen(input.competenceDate ?? input.dueDate);
  if (input.costCenterId) {
    const cc = await prisma.costCenter.findUnique({ where: { id: input.costCenterId } });
    if (!cc || !cc.active) throw new ApArError("INVALID_COST_CENTER");
  }
  const base = {
    description: input.description.trim(),
    amount: input.amountCents / 100,
    amountCents: input.amountCents,
    dueDate: input.dueDate,
    competenceDate: input.competenceDate ?? input.dueDate,
    status: AP_AR_STATUS.OPEN,
    category: input.category ?? "OUTROS",
    costCenterId: input.costCenterId ?? null,
    documentRef: input.documentRef ?? null,
    attachmentUrl: input.attachmentUrl ?? null,
    notes: input.notes ?? null,
    createdById: actorId,
  };
  const row =
    input.kind === "PAYABLE"
      ? await prisma.payable.create({ data: { ...base, vendorRef: input.counterparty ?? null } })
      : await prisma.receivable.create({ data: { ...base, payerRef: input.counterparty ?? null } });
  await writeAuditLog({
    actorId,
    action: "CREATE",
    module: "financeiro",
    resource: resource(input.kind),
    resourceId: row.id,
    entityAfter: row,
  });
  return row;
}

export async function settleApAr(
  kind: ApArKind,
  id: string,
  input: { settledAmountCents?: number; settledAt?: Date; paymentMethod: string; documentRef?: string | null },
  actorId: string
) {
  const repo = delegate(kind);
  const before = await repo.findUnique({ where: { id } });
  if (!before) throw new ApArError("NOT_FOUND", 404);
  if (before.status !== AP_AR_STATUS.OPEN) throw new ApArError("NOT_OPEN", 409);
  const cents = input.settledAmountCents ?? before.amountCents ?? Math.round(before.amount * 100);
  if (!Number.isInteger(cents) || cents <= 0) throw new ApArError("INVALID_AMOUNT");
  if (!input.paymentMethod?.trim()) throw new ApArError("PAYMENT_METHOD_REQUIRED");
  const settledAt = input.settledAt ?? new Date();
  if (settledAt.getTime() > Date.now() + 60_000) throw new ApArError("FUTURE_SETTLEMENT");
  await assertPeriodOpen(settledAt);

  // Só baixa se ainda estiver em aberto (evita baixa dupla em cliques simultâneos).
  const res = await repo.updateMany({
    where: { id, status: AP_AR_STATUS.OPEN },
    data: {
      status: settledStatus(kind),
      settledAt,
      settledAmountCents: cents,
      paymentMethod: input.paymentMethod.trim(),
      documentRef: input.documentRef ?? before.documentRef,
      settledById: actorId,
    },
  });
  if (res.count !== 1) throw new ApArError("NOT_OPEN", 409);
  const after = await repo.findUnique({ where: { id } });
  await writeAuditLog({
    actorId,
    action: "APPROVE",
    module: "financeiro",
    resource: resource(kind),
    resourceId: id,
    entityBefore: before,
    entityAfter: after,
    observation: "Baixa registrada",
  });
  return after;
}

export async function cancelApAr(kind: ApArKind, id: string, reason: string, actorId: string) {
  if (!reason || reason.trim().length < 10) throw new ApArError("REASON_REQUIRED");
  const repo = delegate(kind);
  const before = await repo.findUnique({ where: { id } });
  if (!before) throw new ApArError("NOT_FOUND", 404);
  if (before.status !== AP_AR_STATUS.OPEN) throw new ApArError("ONLY_OPEN_CAN_BE_CANCELED", 409);
  const res = await repo.updateMany({
    where: { id, status: AP_AR_STATUS.OPEN },
    data: { status: AP_AR_STATUS.CANCELED, reversalReason: reason.trim(), reversedAt: new Date(), reversedById: actorId },
  });
  if (res.count !== 1) throw new ApArError("NOT_OPEN", 409);
  const after = await repo.findUnique({ where: { id } });
  await writeAuditLog({
    actorId,
    action: "REJECT",
    module: "financeiro",
    resource: resource(kind),
    resourceId: id,
    entityBefore: before,
    entityAfter: after,
    observation: `Cancelada: ${reason.trim()}`,
  });
  return after;
}

/** Estorno de conta baixada: lançamento reverso negativo, original marcado como REVERSED. */
export async function reverseApAr(kind: ApArKind, id: string, reason: string, actorId: string) {
  if (!reason || reason.trim().length < 10) throw new ApArError("REASON_REQUIRED");
  const repo = delegate(kind);
  const before = await repo.findUnique({ where: { id } });
  if (!before) throw new ApArError("NOT_FOUND", 404);
  if (before.status !== settledStatus(kind)) throw new ApArError("ONLY_SETTLED_CAN_BE_REVERSED", 409);
  const cents = before.settledAmountCents ?? before.amountCents ?? Math.round(before.amount * 100);
  const now = new Date();
  // O estorno entra no mês corrente; o mês da baixa original pode estar fechado sem problema.
  await assertPeriodOpen(now);

  const reversal = await prisma.$transaction(async (tx) => {
    const t = (kind === "PAYABLE" ? tx.payable : tx.receivable) as unknown as typeof prisma.payable;
    const marked = await t.updateMany({
      where: { id, status: settledStatus(kind) },
      data: { status: AP_AR_STATUS.REVERSED, reversedAt: now, reversedById: actorId, reversalReason: reason.trim() },
    });
    if (marked.count !== 1) throw new ApArError("ONLY_SETTLED_CAN_BE_REVERSED", 409);
    const data = {
      description: `Estorno: ${before.description}`.slice(0, 500),
      amount: -cents / 100,
      amountCents: -cents,
      dueDate: now,
      competenceDate: now,
      status: AP_AR_STATUS.REVERSAL,
      category: before.category,
      costCenterId: before.costCenterId,
      settledAt: now,
      settledAmountCents: -cents,
      paymentMethod: before.paymentMethod,
      notes: reason.trim(),
      createdById: actorId,
      reversalOfId: id,
    };
    return kind === "PAYABLE"
      ? tx.payable.create({ data: { ...data, vendorRef: (before as { vendorRef?: string | null }).vendorRef ?? null } })
      : tx.receivable.create({ data: { ...data, payerRef: (before as { payerRef?: string | null }).payerRef ?? null } });
  });

  await writeAuditLog({
    actorId,
    action: "UPDATE",
    module: "financeiro",
    resource: resource(kind),
    resourceId: id,
    entityBefore: before,
    entityAfter: reversal,
    observation: `Estorno por lançamento reverso: ${reason.trim()}`,
  });
  return reversal;
}

export async function listApAr(
  kind: ApArKind,
  opts: { status?: string; costCenterId?: string; from?: Date; to?: Date; take?: number } = {}
) {
  const repo = delegate(kind);
  const where = {
    ...(opts.status ? { status: opts.status } : {}),
    ...(opts.costCenterId ? { costCenterId: opts.costCenterId } : {}),
    ...(opts.from || opts.to ? { dueDate: { ...(opts.from ? { gte: opts.from } : {}), ...(opts.to ? { lte: opts.to } : {}) } } : {}),
  };
  return repo.findMany({
    where,
    orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
    take: Math.min(opts.take ?? 200, 500),
    include: { costCenter: { select: { code: true, name: true } } },
  });
}

function centsOf(r: { amountCents: number | null; amount: number }) {
  return r.amountCents ?? Math.round(r.amount * 100);
}

/** Resumo real: em aberto, vencido, baixado no período (já líquido de estornos). */
export async function apArSummary(kind: ApArKind, period: { from: Date; to: Date }) {
  const repo = delegate(kind);
  const now = new Date();
  const [open, settled] = await Promise.all([
    repo.findMany({ where: { status: AP_AR_STATUS.OPEN }, select: { amount: true, amountCents: true, dueDate: true } }),
    repo.findMany({
      where: {
        status: { in: [settledStatus(kind), AP_AR_STATUS.REVERSED, AP_AR_STATUS.REVERSAL] },
        settledAt: { gte: period.from, lte: period.to },
      },
      select: { amount: true, amountCents: true, settledAmountCents: true, status: true },
    }),
  ]);
  const openCents = open.reduce((s, r) => s + centsOf(r), 0);
  const overdue = open.filter((r) => r.dueDate < now);
  const settledCents = settled.reduce((s, r) => s + (r.settledAmountCents ?? centsOf(r)), 0);
  return {
    openCount: open.length,
    openCents,
    overdueCount: overdue.length,
    overdueCents: overdue.reduce((s, r) => s + centsOf(r), 0),
    settledNetCents: settledCents,
  };
}

// ─── Centros de custo ───

export async function listCostCenters(includeInactive = false) {
  return prisma.costCenter.findMany({
    where: includeInactive ? {} : { active: true },
    orderBy: { code: "asc" },
  });
}

export async function createCostCenter(
  input: { code: string; name: string; departmentId?: string | null },
  actorId: string
) {
  const code = input.code.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{2,20}$/.test(code)) throw new ApArError("INVALID_CODE");
  if (!input.name || input.name.trim().length < 2) throw new ApArError("INVALID_NAME");
  const exists = await prisma.costCenter.findUnique({ where: { code } });
  if (exists) throw new ApArError("CODE_EXISTS", 409);
  if (input.departmentId) {
    const dep = await prisma.department.findUnique({ where: { id: input.departmentId } });
    if (!dep) throw new ApArError("INVALID_DEPARTMENT");
  }
  const row = await prisma.costCenter.create({
    data: { code, name: input.name.trim(), departmentId: input.departmentId ?? null, createdById: actorId },
  });
  await writeAuditLog({ actorId, action: "CREATE", module: "financeiro", resource: "cost_center", resourceId: row.id, entityAfter: row });
  return row;
}

export async function setCostCenterActive(id: string, active: boolean, actorId: string) {
  const before = await prisma.costCenter.findUnique({ where: { id } });
  if (!before) throw new ApArError("NOT_FOUND", 404);
  const after = await prisma.costCenter.update({ where: { id }, data: { active } });
  await writeAuditLog({
    actorId,
    action: "UPDATE",
    module: "financeiro",
    resource: "cost_center",
    resourceId: id,
    entityBefore: before,
    entityAfter: after,
  });
  return after;
}

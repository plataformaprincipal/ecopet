import "server-only";

import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit-log";
import { PAID } from "@/lib/admin/erp/enrich";
import { ApArError } from "@/lib/finance/ap-ar-errors";

/**
 * ERP 3: DRE gerencial e fechamento mensal.
 *
 * - Gerencial, não oficial: não substitui a escrituração do contador.
 * - Só dados reais: razão financeiro, pedidos pagos sem parceiro e contas a pagar/receber baixadas.
 * - Dinheiro de parceiros nunca entra como receita nem como despesa (aparece só como informação).
 * - Fechamento grava uma fotografia (snapshot + hash). Se os dados mudarem depois, a tela avisa.
 */

export const DRE_TZ_OFFSET_HOURS = 3; // America/Sao_Paulo (UTC-3, sem horário de verão desde 2019)

/** Plano de contas gerencial. Códigos estáveis: usados no export e nos fechamentos. */
export const CHART_OF_ACCOUNTS = [
  { code: "3.1.01", key: "commission", group: "REVENUE" },
  { code: "3.1.02", key: "ownSales", group: "REVENUE" },
  { code: "3.1.03", key: "otherRevenue", group: "REVENUE" },
  { code: "3.2.01", key: "commissionReversals", group: "DEDUCTION" },
  { code: "3.2.02", key: "taxes", group: "DEDUCTION" },
  { code: "4.1.01", key: "paymentFees", group: "COST" },
  { code: "4.1.02", key: "chargebacks", group: "COST" },
  { code: "4.1.03", key: "customerRefunds", group: "COST" },
  { code: "5.1.01", key: "opex.INFRAESTRUTURA_TI", group: "EXPENSE" },
  { code: "5.1.02", key: "opex.IA_E_APIS", group: "EXPENSE" },
  { code: "5.1.03", key: "opex.MARKETING", group: "EXPENSE" },
  { code: "5.1.04", key: "opex.PESSOAL", group: "EXPENSE" },
  { code: "5.1.05", key: "opex.SERVICOS_PROFISSIONAIS", group: "EXPENSE" },
  { code: "5.1.99", key: "opex.OUTROS", group: "EXPENSE" },
  { code: "9.1.01", key: "info.partnerMoney", group: "THIRD_PARTY" },
  { code: "9.1.02", key: "info.partnerPayouts", group: "THIRD_PARTY" },
] as const;

export type DreLine = { code: string; key: string; group: string; cents: number; estimated?: boolean };
export type Dre = {
  period: string;
  from: string;
  to: string;
  lines: DreLine[];
  totals: {
    grossRevenueCents: number;
    deductionsCents: number;
    netRevenueCents: number;
    costsCents: number;
    grossProfitCents: number;
    expensesCents: number;
    resultCents: number;
  };
  info: { aiCostUsdEstimated: number; paymentFeesEstimated: boolean };
};

export function parsePeriod(period: string) {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(period);
  if (!m) throw new ApArError("INVALID_PERIOD");
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const from = new Date(Date.UTC(y, mo - 1, 1, DRE_TZ_OFFSET_HOURS));
  const to = new Date(Date.UTC(y, mo, 1, DRE_TZ_OFFSET_HOURS));
  return { from, to };
}

export function periodOf(date: Date) {
  const local = new Date(date.getTime() - DRE_TZ_OFFSET_HOURS * 3_600_000);
  return `${local.getUTCFullYear()}-${String(local.getUTCMonth() + 1).padStart(2, "0")}`;
}

const OPEX_KEYS = ["INFRAESTRUTURA_TI", "IA_E_APIS", "MARKETING", "PESSOAL", "SERVICOS_PROFISSIONAIS"];
const NON_OPEX = ["IMPOSTOS", "TARIFAS_PAGAMENTO", "ESTORNO_CLIENTE", "REPASSE_PARCEIRO"];

/** Agrupa contas baixadas (já líquidas de estornos) por categoria, em centavos. */
export function sumByCategory(rows: Array<{ category: string | null; settledAmountCents: number | null; amountCents: number | null; amount: number }>) {
  const out: Record<string, number> = {};
  for (const r of rows) {
    const c = r.category ?? "OUTROS";
    out[c] = (out[c] ?? 0) + (r.settledAmountCents ?? r.amountCents ?? Math.round(r.amount * 100));
  }
  return out;
}

/** Monta a DRE a partir dos valores apurados. Função pura (testável sem banco). */
export function buildDre(
  period: string,
  range: { from: Date; to: Date },
  v: {
    commission: number;
    ownSales: number;
    commissionReversals: number;
    taxLedger: number;
    feesActual: number;
    feesEstimated: number;
    chargebacks: number;
    partnerMoney: number;
    payables: Record<string, number>;
    receivables: Record<string, number>;
    aiCostUsd: number;
  }
): Dre {
  const otherRevenue = Object.values(v.receivables).reduce((s, x) => s + x, 0);
  const feesFromLedger = v.feesActual !== 0 ? v.feesActual : v.feesEstimated;
  const paymentFeesEstimated = v.feesActual === 0 && v.feesEstimated !== 0;
  const opex: Record<string, number> = {};
  for (const [cat, cents] of Object.entries(v.payables)) {
    if (NON_OPEX.includes(cat)) continue;
    const key = OPEX_KEYS.includes(cat) ? cat : "OUTROS";
    opex[key] = (opex[key] ?? 0) + cents;
  }
  const values: Record<string, number> = {
    commission: v.commission,
    ownSales: v.ownSales,
    otherRevenue,
    commissionReversals: v.commissionReversals,
    taxes: v.taxLedger + (v.payables.IMPOSTOS ?? 0),
    paymentFees: feesFromLedger + (v.payables.TARIFAS_PAGAMENTO ?? 0),
    chargebacks: v.chargebacks,
    customerRefunds: v.payables.ESTORNO_CLIENTE ?? 0,
    "info.partnerMoney": v.partnerMoney,
    "info.partnerPayouts": v.payables.REPASSE_PARCEIRO ?? 0,
  };
  for (const k of [...OPEX_KEYS, "OUTROS"]) values[`opex.${k}`] = opex[k] ?? 0;

  const lines: DreLine[] = CHART_OF_ACCOUNTS.map((a) => ({
    code: a.code,
    key: a.key,
    group: a.group,
    cents: values[a.key] ?? 0,
    ...(a.key === "paymentFees" && paymentFeesEstimated ? { estimated: true } : {}),
  }));
  const sum = (g: string) => lines.filter((l) => l.group === g).reduce((s, l) => s + l.cents, 0);
  const grossRevenueCents = sum("REVENUE");
  const deductionsCents = sum("DEDUCTION");
  const netRevenueCents = grossRevenueCents - deductionsCents;
  const costsCents = sum("COST");
  const grossProfitCents = netRevenueCents - costsCents;
  const expensesCents = sum("EXPENSE");
  return {
    period,
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    lines,
    totals: {
      grossRevenueCents,
      deductionsCents,
      netRevenueCents,
      costsCents,
      grossProfitCents,
      expensesCents,
      resultCents: grossProfitCents - expensesCents,
    },
    info: { aiCostUsdEstimated: v.aiCostUsd, paymentFeesEstimated },
  };
}

async function ledger(types: string[], r: { from: Date; to: Date }) {
  const agg = await prisma.financialLedgerEntry.aggregate({
    where: { entryType: { in: types as never }, occurredAt: { gte: r.from, lt: r.to }, status: { not: "BLOCKED" } },
    _sum: { amountCents: true },
  });
  return agg._sum.amountCents ?? 0;
}

export async function computeDre(period: string): Promise<Dre> {
  const r = parsePeriod(period);
  const settled = { settledAt: { gte: r.from, lt: r.to } };
  const sel = { category: true, settledAmountCents: true, amountCents: true, amount: true } as const;
  const [commission, commissionReversals, taxLedger, feesActual, feesEstimated, chargebacks, partnerPayable, partnerReversal, own, payables, receivables, ai] =
    await Promise.all([
      ledger(["PLATFORM_COMMISSION", "PLATFORM_FIXED_FEE"], r),
      ledger(["REVERSAL_PLATFORM_COMMISSION", "REVERSAL_PLATFORM_FIXED_FEE"], r),
      ledger(["TAX_ESTIMATE"], r),
      ledger(["GATEWAY_FEE_ACTUAL", "GATEWAY_FEE_ADJUSTMENT"], r),
      ledger(["GATEWAY_FEE_ESTIMATED"], r),
      ledger(["CHARGEBACK"], r),
      ledger(["PARTNER_PAYABLE"], r),
      ledger(["REVERSAL_PARTNER_PAYABLE"], r),
      prisma.order.aggregate({
        where: { partnerId: null, status: { in: [...PAID] }, createdAt: { gte: r.from, lt: r.to } },
        _sum: { total: true },
      }),
      prisma.payable.findMany({ where: { status: { in: ["PAID", "REVERSED", "REVERSAL"] }, ...settled }, select: sel }),
      prisma.receivable.findMany({ where: { status: { in: ["RECEIVED", "REVERSED", "REVERSAL"] }, ...settled }, select: sel }),
      prisma.aIExecution.aggregate({ where: { createdAt: { gte: r.from, lt: r.to } }, _sum: { estimatedCostUsd: true } }),
    ]);
  return buildDre(period, r, {
    commission,
    ownSales: Math.round((own._sum.total ?? 0) * 100),
    commissionReversals,
    taxLedger,
    feesActual,
    feesEstimated,
    chargebacks,
    partnerMoney: partnerPayable - partnerReversal,
    payables: sumByCategory(payables),
    receivables: sumByCategory(receivables),
    aiCostUsd: Math.round((ai._sum.estimatedCostUsd ?? 0) * 10_000) / 10_000,
  });
}

export function hashDre(dre: Dre) {
  return createHash("sha256").update(JSON.stringify({ lines: dre.lines, totals: dre.totals })).digest("hex");
}

export function dreToCsv(dre: Dre, labels: Record<string, string> = {}) {
  const rows = [["periodo", "conta", "descricao", "grupo", "valor_brl", "estimado"]];
  for (const l of dre.lines) {
    rows.push([dre.period, l.code, labels[l.key] ?? l.key, l.group, (l.cents / 100).toFixed(2), l.estimated ? "sim" : ""]);
  }
  for (const [k, v] of Object.entries(dre.totals)) rows.push([dre.period, "", k, "TOTAL", (v / 100).toFixed(2), ""]);
  rows.push([dre.period, "", "aviso", "", "DRE gerencial, nao substitui a escrituracao contabil oficial", ""]);
  return rows.map((r) => r.map((c) => (/[",;\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(";")).join("\n");
}

// ─── Fechamento ───

export async function closedPeriodFor(date: Date) {
  return prisma.accountingPeriodClose.findFirst({ where: { period: periodOf(date), status: "CLOSED" } });
}

/** Bloqueia lançamentos com data em mês fechado. */
export async function assertPeriodOpen(...dates: Array<Date | null | undefined>) {
  for (const d of dates) {
    if (!d) continue;
    if (await closedPeriodFor(d)) throw new ApArError("PERIOD_CLOSED", 409);
  }
}

export async function closePeriod(period: string, actorId: string, notes?: string | null) {
  const { to } = parsePeriod(period);
  if (to.getTime() > Date.now()) throw new ApArError("PERIOD_NOT_ENDED", 409);
  const existing = await prisma.accountingPeriodClose.findFirst({ where: { period, status: "CLOSED" } });
  if (existing) throw new ApArError("ALREADY_CLOSED", 409);
  const dre = await computeDre(period);
  const row = await prisma.accountingPeriodClose.create({
    data: {
      period,
      snapshot: JSON.parse(JSON.stringify(dre)),
      snapshotHash: hashDre(dre),
      closedById: actorId,
      notes: notes?.trim() || null,
    },
  });
  await writeAuditLog({
    actorId,
    action: "APPROVE",
    module: "contabil",
    resource: "period_close",
    resourceId: row.id,
    entityAfter: { period, snapshotHash: row.snapshotHash, totals: dre.totals },
    observation: `Fechamento ${period}`,
  });
  return row;
}

export async function reopenPeriod(id: string, reason: string, actorId: string) {
  if (!reason || reason.trim().length < 10) throw new ApArError("REASON_REQUIRED");
  const before = await prisma.accountingPeriodClose.findUnique({ where: { id } });
  if (!before) throw new ApArError("NOT_FOUND", 404);
  const res = await prisma.accountingPeriodClose.updateMany({
    where: { id, status: "CLOSED" },
    data: { status: "REOPENED", reopenedAt: new Date(), reopenedById: actorId, reopenReason: reason.trim() },
  });
  if (res.count !== 1) throw new ApArError("NOT_CLOSED", 409);
  await writeAuditLog({
    actorId,
    action: "UPDATE",
    module: "contabil",
    resource: "period_close",
    resourceId: id,
    entityBefore: { period: before.period, status: before.status, snapshotHash: before.snapshotHash },
    entityAfter: { status: "REOPENED" },
    observation: `Reabertura ${before.period}: ${reason.trim()}`,
  });
  return prisma.accountingPeriodClose.findUnique({ where: { id } });
}

export async function listClosings() {
  return prisma.accountingPeriodClose.findMany({
    orderBy: [{ period: "desc" }, { closedAt: "desc" }],
    take: 60,
    select: {
      id: true,
      period: true,
      status: true,
      snapshotHash: true,
      closedById: true,
      closedAt: true,
      notes: true,
      reopenedAt: true,
      reopenReason: true,
    },
  });
}

/** DRE ao vivo + fechamento vigente; avisa se os dados mudaram depois do fechamento. */
export async function dreWithClosing(period: string) {
  const live = await computeDre(period);
  const closing = await prisma.accountingPeriodClose.findFirst({ where: { period, status: "CLOSED" } });
  return {
    live,
    closing: closing
      ? { id: closing.id, closedAt: closing.closedAt, snapshotHash: closing.snapshotHash, snapshot: closing.snapshot as unknown as Dre }
      : null,
    driftSinceClose: closing ? closing.snapshotHash !== hashDre(live) : false,
  };
}

/** Linhas da DRE para planilha/PDF (rótulos já traduzidos pelo chamador). */
export function dreTable(dre: Dre, labels: Record<string, string> = {}) {
  const headers = ["Conta", "Descrição", "Grupo", "Valor (R$)", "Estimado"];
  const rows: string[][] = dre.lines.map((l) => [l.code, labels[l.key] ?? l.key, l.group, (l.cents / 100).toFixed(2), l.estimated ? "sim" : ""]);
  for (const [k, v] of Object.entries(dre.totals)) rows.push(["", labels[`t.${k}`] ?? k, "TOTAL", (v / 100).toFixed(2), ""]);
  return { headers, rows };
}

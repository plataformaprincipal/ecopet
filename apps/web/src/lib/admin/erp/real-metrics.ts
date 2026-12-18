import "server-only";
import { prisma } from "@/lib/prisma";
import { PAID } from "@/lib/admin/erp/enrich";

/**
 * Métricas reais para o ERP. Regra: nenhum número demonstrativo.
 * - Receita própria da EccoPet ≠ GMV: vem do razão (comissão + taxa fixa − estornos)
 *   e das vendas próprias (pedidos sem parceiro: IA, planos, catálogo EccoPet).
 * - Dinheiro de parceiros (a repassar) é separado e nunca entra como receita.
 * - Quando não há fonte de dados, o valor é NOT_AVAILABLE (a UI mostra "—"), nunca 0 inventado.
 */
export const NOT_AVAILABLE = "—";

const OWN_CREDIT = ["PLATFORM_COMMISSION", "PLATFORM_FIXED_FEE"] as const;
const OWN_REVERSAL = ["REVERSAL_PLATFORM_COMMISSION", "REVERSAL_PLATFORM_FIXED_FEE"] as const;

export type Period = { from: Date; to?: Date };

function range(p: Period) {
  return p.to ? { gte: p.from, lt: p.to } : { gte: p.from };
}

async function ledgerSum(types: readonly string[], p: Period): Promise<number> {
  const agg = await prisma.financialLedgerEntry.aggregate({
    where: { entryType: { in: types as never }, occurredAt: range(p), status: { not: "BLOCKED" } },
    _sum: { amountCents: true },
  });
  return agg._sum.amountCents ?? 0;
}

/** Receita própria (R$) no período, separada em comissão de marketplace e vendas próprias. */
export async function ownRevenue(p: Period) {
  const [credit, reversal, ownSales] = await Promise.all([
    ledgerSum(OWN_CREDIT, p),
    ledgerSum(OWN_REVERSAL, p),
    prisma.order.aggregate({
      where: { partnerId: null, status: { in: [...PAID] }, createdAt: range(p) },
      _sum: { total: true },
    }),
  ]);
  const commission = (credit - reversal) / 100;
  const own = ownSales._sum.total ?? 0;
  return { commission, ownSales: own, total: Math.round((commission + own) * 100) / 100 };
}

/** Valor de parceiros registrado no razão (a repassar), líquido de estornos. Não é receita. */
export async function partnerMoney(p: Period): Promise<number> {
  const [payable, reversal] = await Promise.all([
    ledgerSum(["PARTNER_PAYABLE"], p),
    ledgerSum(["REVERSAL_PARTNER_PAYABLE"], p),
  ]);
  return (payable - reversal) / 100;
}

/** Custo real de IA (USD) registrado nas execuções e no uso de tokens. */
export async function aiCostUsd(p: Period): Promise<{ usd: number; executions: number }> {
  const [exec, tokens] = await Promise.all([
    prisma.aIExecution.aggregate({
      where: { createdAt: range(p) },
      _sum: { estimatedCostUsd: true },
      _count: { _all: true },
    }),
    prisma.aITokenUsage.aggregate({ where: { usageDate: range(p) }, _sum: { estimatedCost: true } }),
  ]);
  const usd = (exec._sum.estimatedCostUsd ?? 0) + (tokens._sum.estimatedCost ?? 0);
  return { usd: Math.round(usd * 10_000) / 10_000, executions: exec._count._all };
}

export async function activeAiModels(): Promise<number> {
  return prisma.aIModel.count({ where: { status: "ACTIVE" } });
}

export async function expensesInPeriod(p: Period): Promise<number> {
  const [tx, payables] = await Promise.all([
    prisma.financialTransaction.aggregate({ where: { type: "EXPENSE", createdAt: range(p) }, _sum: { amount: true } }),
    // Contas pagas (e estornos de contas pagas, com valor negativo) pela data da baixa.
    prisma.payable.findMany({
      where: { status: { in: ["PAID", "REVERSED", "REVERSAL"] }, OR: [{ settledAt: range(p) }, { settledAt: null, dueDate: range(p) }] },
      select: { amount: true, amountCents: true, settledAmountCents: true },
    }),
  ]);
  const payableCents = payables.reduce(
    (s, r) => s + (r.settledAmountCents ?? r.amountCents ?? Math.round(r.amount * 100)),
    0
  );
  return Math.round((tx._sum.amount ?? 0) * 100 + payableCents) / 100;
}

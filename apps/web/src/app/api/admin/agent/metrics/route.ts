import { apiSuccess } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { monthStartSaoPaulo } from "@/lib/ai-commerce/plan-window";
import { getAgentSettings } from "@/lib/agent/settings";

export const dynamic = "force-dynamic";

/** Custos e uso do agente no mês (São Paulo), por escopo, departamento, status e voz. */
export async function GET() {
  const { user, error } = await requireAdmin({ path: "/api/admin/agent/metrics" });
  if (error || !user) return error!;
  const since = monthStartSaoPaulo(new Date());
  const [byScope, byDept, byStatus, credits, voice, settings, pending] = await Promise.all([
    prisma.agentRun.groupBy({ by: ["scope"], where: { createdAt: { gte: since } }, _sum: { costUsd: true, creditsCharged: true, inputTokens: true, outputTokens: true }, _count: true }),
    prisma.agentRun.groupBy({ by: ["department"], where: { createdAt: { gte: since }, scope: "CORPORATE" }, _sum: { costUsd: true }, _count: true }),
    prisma.agentRun.groupBy({ by: ["status"], where: { createdAt: { gte: since } }, _count: true }),
    prisma.agentCreditEntry.groupBy({ by: ["kind"], where: { createdAt: { gte: since } }, _sum: { delta: true }, _count: true }),
    prisma.aIUsage.aggregate({ where: { module: { in: ["voice", "agent-voice", "chat-voice", "dr-ecco-voice"] }, createdAt: { gte: since } }, _sum: { estimatedCost: true }, _count: true }),
    getAgentSettings(),
    prisma.agentStep.count({ where: { status: "AWAITING_APPROVAL" } }),
  ]);
  return apiSuccess({
    since: since.toISOString(),
    budgets: { user: settings.monthlyUserBudgetUsd, corporate: settings.monthlyCorporateBudgetUsd },
    byScope: byScope.map((r) => ({ scope: r.scope, runs: r._count, costUsd: r._sum.costUsd ?? 0, credits: r._sum.creditsCharged ?? 0, tokens: (r._sum.inputTokens ?? 0) + (r._sum.outputTokens ?? 0) })),
    byDepartment: byDept.map((r) => ({ department: r.department, runs: r._count, costUsd: r._sum.costUsd ?? 0 })),
    byStatus: byStatus.map((r) => ({ status: r.status, runs: r._count })),
    credits: credits.map((r) => ({ kind: r.kind, entries: r._count, total: r._sum.delta ?? 0 })),
    voice: { requests: voice._count, costUsd: voice._sum.estimatedCost ?? 0 },
    pendingApprovals: pending,
  });
}

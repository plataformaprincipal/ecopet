import { apiSuccess } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** Auditoria: todas as tarefas do agente (usuários e corporativo). */
export async function GET(request: Request) {
  const { user, error } = await requireAdmin({ path: "/api/admin/agent/runs" });
  if (error || !user) return error!;
  const url = new URL(request.url);
  const scope = url.searchParams.get("scope");
  const status = url.searchParams.get("status");
  const runs = await prisma.agentRun.findMany({
    where: {
      ...(scope === "USER" || scope === "CORPORATE" ? { scope } : {}),
      ...(status ? { status: status as never } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      scope: true,
      department: true,
      title: true,
      status: true,
      inputMode: true,
      creditsCharged: true,
      costUsd: true,
      model: true,
      error: true,
      createdAt: true,
      user: { select: { id: true, name: true, email: true, role: true } },
      steps: { select: { toolName: true, status: true, sensitive: true }, orderBy: { index: "asc" } },
    },
  });
  return apiSuccess(runs.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })));
}

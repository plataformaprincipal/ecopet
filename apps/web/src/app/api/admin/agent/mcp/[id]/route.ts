import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { writeAiAuditLog } from "@/lib/ai/ai-audit";
import { mcpServerSchema, publicServer } from "@/lib/agent/mcp-admin";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireAdmin({ path: "/api/admin/agent/mcp" });
  if (error || !user) return error!;
  const { id } = await params;
  const parsed = mcpServerSchema.partial().omit({ slug: true }).safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return apiFailure("VALIDATION", parsed.error.errors[0]?.message ?? "Dados inválidos", 400);
  const row = await prisma.agentMcpServer.update({ where: { id }, data: { ...parsed.data, toolCacheAt: null } }).catch(() => null);
  if (!row) return apiFailure("NOT_FOUND", "Servidor não encontrado.", 404);
  await writeAiAuditLog({ userId: user.id, role: user.role, module: "agent", action: "mcp:update", entityType: "AgentMcpServer", entityId: id, decision: "EXECUTED", metadata: parsed.data });
  return apiSuccess(publicServer(row));
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireAdmin({ path: "/api/admin/agent/mcp" });
  if (error || !user) return error!;
  const { id } = await params;
  const row = await prisma.agentMcpServer.delete({ where: { id } }).catch(() => null);
  if (!row) return apiFailure("NOT_FOUND", "Servidor não encontrado.", 404);
  await writeAiAuditLog({ userId: user.id, role: user.role, module: "agent", action: "mcp:delete", entityType: "AgentMcpServer", entityId: id, decision: "EXECUTED", metadata: { slug: row.slug } });
  return apiSuccess({ deleted: true });
}

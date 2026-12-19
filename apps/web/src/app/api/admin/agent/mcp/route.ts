import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { mcpServerSchema, publicServer } from "@/lib/agent/mcp-admin";
import { writeAiAuditLog } from "@/lib/ai/ai-audit";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, error } = await requireAdmin({ path: "/api/admin/agent/mcp" });
  if (error || !user) return error!;
  const rows = await prisma.agentMcpServer.findMany({ orderBy: { createdAt: "asc" } });
  return apiSuccess(rows.map(publicServer));
}

/** Cadastra um servidor MCP. Começa desligado; segredo só por variável de ambiente. */
export async function POST(request: Request) {
  const { user, error } = await requireAdmin({ path: "/api/admin/agent/mcp" });
  if (error || !user) return error!;
  const parsed = mcpServerSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return apiFailure("VALIDATION", parsed.error.errors[0]?.message ?? "Dados inválidos", 400);
  const exists = await prisma.agentMcpServer.findUnique({ where: { slug: parsed.data.slug } });
  if (exists) return apiFailure("DUPLICATE", "Já existe um servidor com esse identificador.", 409);
  const row = await prisma.agentMcpServer.create({ data: { ...parsed.data, authEnvVar: parsed.data.authEnvVar ?? null, createdById: user.id } });
  await writeAiAuditLog({ userId: user.id, role: user.role, module: "agent", action: "mcp:create", entityType: "AgentMcpServer", entityId: row.id, decision: "EXECUTED", metadata: { slug: row.slug, url: row.url, enabled: row.enabled } });
  return apiSuccess(publicServer(row));
}

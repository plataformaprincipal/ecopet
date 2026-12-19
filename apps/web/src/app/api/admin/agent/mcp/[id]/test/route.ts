import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { refreshMcpTools } from "@/lib/agent/tools";

export const dynamic = "force-dynamic";

/** Testa a conexão (initialize + tools/list) e atualiza a lista de ferramentas. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireAdmin({ path: "/api/admin/agent/mcp" });
  if (error || !user) return error!;
  const { id } = await params;
  const row = await prisma.agentMcpServer.findUnique({ where: { id } });
  if (!row) return apiFailure("NOT_FOUND", "Servidor não encontrado.", 404);
  try {
    const tools = await refreshMcpTools(row, true);
    return apiSuccess({ ok: true, tools: tools.map((t) => ({ name: t.name, description: t.description })) });
  } catch (e) {
    return apiFailure("MCP_TEST_FAILED", e instanceof Error ? e.message.slice(0, 200) : "Falha ao conectar.", 502);
  }
}

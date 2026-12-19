import { apiSuccess } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth/guards";
import { getAgentSettings, updateAgentSettings } from "@/lib/agent/settings";
import { staticAgentToolCatalog } from "@/lib/agent/tools";
import { writeAiAuditLog } from "@/lib/ai/ai-audit";
import { agentErrorResponse } from "@/lib/agent/http";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, error } = await requireAdmin({ path: "/api/admin/agent/settings" });
  if (error || !user) return error!;
  return apiSuccess({ settings: await getAgentSettings(true), tools: staticAgentToolCatalog() });
}

/** Governança do agente: liga/desliga, créditos, limites, orçamento e ferramentas. */
export async function PUT(request: Request) {
  const { user, error } = await requireAdmin({ path: "/api/admin/agent/settings" });
  if (error || !user) return error!;
  try {
    const body = await request.json().catch(() => ({}));
    const before = await getAgentSettings(true);
    const settings = await updateAgentSettings(body, user.id);
    await writeAiAuditLog({
      userId: user.id,
      role: user.role,
      module: "agent",
      action: "settings:update",
      entityType: "AgentSetting",
      entityId: "default",
      decision: "EXECUTED",
      metadata: { before, after: settings },
    });
    return apiSuccess({ settings });
  } catch (e) {
    return agentErrorResponse(e);
  }
}

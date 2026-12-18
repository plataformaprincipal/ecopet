import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth/guards";
import { getAgentRunForUser } from "@/lib/agent/runner";
import { publicRun } from "@/lib/agent/http";
import { canUseCorporateAgent } from "@/lib/agent/policy";

export const dynamic = "force-dynamic";

/** Progresso de uma tarefa (a tela consulta enquanto ela roda). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;
  const { id } = await params;
  const run = await getAgentRunForUser(id, user.id);
  if (!run) return apiFailure("NOT_FOUND", "Tarefa não encontrada.", 404);
  return apiSuccess(publicRun(run, { showCost: canUseCorporateAgent(user.role) }));
}

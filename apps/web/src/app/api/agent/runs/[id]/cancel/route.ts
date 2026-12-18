import { apiSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth/guards";
import { cancelAgentRun, getAgentRunForUser } from "@/lib/agent/runner";
import { agentErrorResponse, publicRun } from "@/lib/agent/http";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;
  const { id } = await params;
  try {
    await cancelAgentRun({ runId: id, userId: user.id });
    const run = await getAgentRunForUser(id, user.id);
    return apiSuccess(publicRun(run!));
  } catch (e) {
    return agentErrorResponse(e);
  }
}

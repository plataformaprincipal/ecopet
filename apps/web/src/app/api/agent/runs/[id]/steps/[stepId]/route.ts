import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth/guards";
import { after } from "next/server";
import { continueAgentRun, decideAgentStep, getAgentRunForUser } from "@/lib/agent/runner";
import { agentErrorResponse, publicRun } from "@/lib/agent/http";
import { canUseCorporateAgent } from "@/lib/agent/policy";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const schema = z.object({ decision: z.enum(["approve", "reject"]) });

/** Autorização explícita do usuário para uma ação sensível. A decisão vem do clique, nunca do modelo. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string; stepId: string }> }) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return apiFailure("VALIDATION", "Decisão inválida.", 400);
  const { id, stepId } = await params;
  try {
    await decideAgentStep({ runId: id, stepId, userId: user.id, role: user.role, approve: parsed.data.decision === "approve" });
    after(() => continueAgentRun(id, user.role).catch((e) => console.error("[agent] resume", id, e)));
    const run = await getAgentRunForUser(id, user.id);
    return apiSuccess(publicRun(run!, { showCost: canUseCorporateAgent(user.role) }));
  } catch (e) {
    return agentErrorResponse(e);
  }
}

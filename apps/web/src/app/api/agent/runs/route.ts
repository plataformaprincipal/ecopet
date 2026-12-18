import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth/guards";
import { after } from "next/server";
import { continueAgentRun, createAgentRun, getAgentRunForUser } from "@/lib/agent/runner";
import { agentErrorResponse, publicRun } from "@/lib/agent/http";
import { canUseCorporateAgent } from "@/lib/agent/policy";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const schema = z.object({
  goal: z.string().trim().min(2).max(4000),
  scope: z.enum(["USER", "CORPORATE"]).default("USER"),
  department: z.string().max(20).optional().nullable(),
  inputMode: z.enum(["text", "voice"]).default("text"),
  locale: z.string().max(16).optional(),
});

/** Cria e executa uma tarefa do EccoPet Agent. */
export async function POST(request: Request) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return apiFailure("VALIDATION", parsed.error.errors[0]?.message ?? "Dados inválidos", 400);
  try {
    const run = await createAgentRun({ userId: user.id, role: user.role, ...parsed.data });
    after(() => continueAgentRun(run.id, user.role).catch((e) => console.error("[agent] run", run.id, e)));
    const full = await getAgentRunForUser(run.id, user.id);
    return apiSuccess(publicRun(full!, { showCost: canUseCorporateAgent(user.role) }));
  } catch (e) {
    return agentErrorResponse(e);
  }
}

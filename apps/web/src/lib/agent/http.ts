import { apiFailure } from "@/lib/api-response";
import { AiRuntimeError } from "@/lib/ai/ai-errors";
import { AgentError } from "./runner";

export function agentErrorResponse(e: unknown) {
  if (e instanceof AgentError) return apiFailure(e.code, e.message, e.status);
  if (e instanceof AiRuntimeError) return apiFailure(e.code, e.message, e.status);
  console.error("[agent]", e);
  return apiFailure("AGENT_ERROR", "Não foi possível concluir a tarefa agora.", 500);
}

/** Forma pública de uma tarefa (sem dados internos). */
export function publicRun(run: {
  id: string;
  scope: string;
  department: string | null;
  title: string;
  goal: string;
  status: string;
  inputMode: string;
  answer: string | null;
  error: string | null;
  creditsReserved: number;
  creditsCharged: number;
  costUsd: number;
  createdAt: Date;
  finishedAt: Date | null;
  steps?: Array<{ id: string; index: number; kind: string; status: string; toolName: string | null; title: string; input: unknown; output: unknown; sensitive: boolean; latencyMs: number; createdAt: Date }>;
  deliverables?: Array<{ id: string; title: string; kind: string; createdAt: Date }>;
}, opts: { showCost?: boolean } = {}) {
  return {
    id: run.id,
    scope: run.scope,
    department: run.department,
    title: run.title,
    goal: run.goal,
    status: run.status,
    inputMode: run.inputMode,
    answer: run.answer,
    error: run.error,
    creditsReserved: run.creditsReserved,
    creditsCharged: run.creditsCharged,
    costUsd: opts.showCost ? run.costUsd : undefined,
    createdAt: run.createdAt.toISOString(),
    finishedAt: run.finishedAt?.toISOString() ?? null,
    steps: (run.steps ?? []).map((s) => ({
      id: s.id,
      index: s.index,
      kind: s.kind,
      status: s.status,
      toolName: s.toolName,
      title: s.title,
      input: s.input,
      output: s.kind === "ANSWER" ? null : s.output,
      sensitive: s.sensitive,
      latencyMs: s.latencyMs,
      createdAt: s.createdAt.toISOString(),
    })),
    deliverables: (run.deliverables ?? []).map((d) => ({ ...d, createdAt: d.createdAt.toISOString(), href: `/api/agent/deliverables/${d.id}` })),
  };
}

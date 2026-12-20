import { replyLocale } from "@/lib/ai/reply-locale";
import "server-only";
import type { Prisma, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { normalizeLocale, type AiLocale } from "@/lib/ai/ai-config";
import { enforceAiLimits } from "@/lib/ai/ai-rate-limit";
import { enterpriseGenerate } from "@/lib/ai/enterprise/openai-gateway";
import { resolveEnterpriseModel } from "@/lib/ai/enterprise/model-strategy";
import { writeAiAuditLog } from "@/lib/ai/ai-audit";
import type { AiChatMessage } from "@/lib/ai/types";
import { estimateOpenAiCostUsd } from "@/lib/ai-commerce/models";
import { monthStartSaoPaulo } from "@/lib/ai-commerce/plan-window";
import { getAgentSettings } from "./settings";
import { agentSystemPrompt } from "./prompts";
import { buildAgentToolset } from "./tools";
import { AgentCreditError, ensureMonthlyAgentCredits, reserveAgentCredits, settleAgentCredits } from "./credits";
import {
  budgetExceeded,
  canUseCorporateAgent,
  canUseUserAgent,
  chargeForRun,
  isAgentDepartment,
  maxRunCredits,
  redactForLog,
  type AgentDepartment,
  type AgentScopeName,
  type AgentSettings,
} from "./policy";
import type { AgentToolContext, AgentToolDef } from "./types";

export class AgentError extends Error {
  constructor(public code: string, message: string, public status = 400) {
    super(message);
  }
}

type RunRow = Prisma.AgentRunGetPayload<{ include: { steps: true } }>;

const MAX_TOOLS_PER_ROUND = 3;
const TOOL_RESULT_CHARS = 6000;

export async function monthlyAgentSpendUsd(scope: AgentScopeName, now = new Date()): Promise<number> {
  const agg = await prisma.agentRun.aggregate({
    where: { scope, createdAt: { gte: monthStartSaoPaulo(now) } },
    _sum: { costUsd: true },
  });
  return agg._sum.costUsd ?? 0;
}

function assertAllowed(settings: AgentSettings, role: string, scope: AgentScopeName, department: AgentDepartment | null) {
  if (!settings.enabled) throw new AgentError("AGENT_DISABLED", "O EccoPet Agent está desligado pela administração.", 503);
  if (scope === "USER") {
    if (!settings.userAgentEnabled) throw new AgentError("AGENT_DISABLED", "O EccoPet Agent está desligado pela administração.", 503);
    if (!canUseUserAgent(role)) throw new AgentError("FORBIDDEN", "Sem permissão.", 403);
  } else {
    if (!settings.corporateAgentEnabled) throw new AgentError("AGENT_DISABLED", "O agente corporativo está desligado.", 503);
    if (!canUseCorporateAgent(role)) throw new AgentError("FORBIDDEN", "Só administradores usam o agente corporativo.", 403);
    if (!department || !settings.departments.includes(department)) {
      throw new AgentError("DEPARTMENT_DISABLED", "Departamento indisponível.", 403);
    }
  }
}

function titleFrom(goal: string) {
  const t = goal.replace(/\s+/g, " ").trim();
  return t.length > 80 ? `${t.slice(0, 77)}…` : t;
}

/**
 * Cria a tarefa e reserva créditos. A execução (continueAgentRun) roda em
 * seguida, em segundo plano, para a tela acompanhar o progresso.
 */
export async function createAgentRun(input: {
  userId: string;
  role: UserRole;
  scope: AgentScopeName;
  department?: string | null;
  goal: string;
  inputMode?: "text" | "voice";
  locale?: string | null;
}) {
  const settings = await getAgentSettings();
  const department = input.scope === "CORPORATE" && isAgentDepartment(input.department) ? input.department : null;
  assertAllowed(settings, input.role, input.scope, department);

  const budget = input.scope === "CORPORATE" ? settings.monthlyCorporateBudgetUsd : settings.monthlyUserBudgetUsd;
  if (budgetExceeded(await monthlyAgentSpendUsd(input.scope), budget)) {
    throw new AgentError("AGENT_BUDGET_EXCEEDED", "O orçamento mensal do agente foi atingido. Fale com a administração.", 429);
  }
  await enforceAiLimits(input.userId);

  const locale = replyLocale(input.goal, input.locale);
  const run = await prisma.agentRun.create({
    data: {
      userId: input.userId,
      scope: input.scope,
      department,
      title: titleFrom(input.goal),
      goal: input.goal,
      inputMode: input.inputMode === "voice" ? "voice" : "text",
      locale,
    },
  });

  if (input.scope === "USER") {
    try {
      await ensureMonthlyAgentCredits(input.userId, settings);
      const reserved = await reserveAgentCredits({
        userId: input.userId,
        runId: run.id,
        min: Math.max(1, settings.creditsPerRun),
        max: maxRunCredits(settings),
      });
      await prisma.agentRun.update({ where: { id: run.id }, data: { creditsReserved: reserved } });
    } catch (e) {
      const code = e instanceof AgentCreditError ? e.code : "CREDITS_ERROR";
      await prisma.agentRun.update({
        where: { id: run.id },
        data: { status: "FAILED", error: code, finishedAt: new Date() },
      });
      if (e instanceof AgentCreditError) throw new AgentError(code, e.message, 402);
      throw e;
    }
  }

  await writeAiAuditLog({
    userId: input.userId,
    role: input.role,
    module: "agent",
    action: "run:start",
    entityType: "AgentRun",
    entityId: run.id,
    decision: "ALLOW",
    metadata: { scope: input.scope, department, inputMode: run.inputMode },
  });

  return run;
}

function toolSchemas(tools: AgentToolDef[]) {
  return tools.map((t) => ({
    type: "function" as const,
    function: { name: t.name, description: t.description, parameters: t.parameters as never },
  }));
}

function resultText(v: unknown) {
  try {
    return JSON.stringify(v ?? null).slice(0, TOOL_RESULT_CHARS);
  } catch {
    return String(v).slice(0, TOOL_RESULT_CHARS);
  }
}

/** Reconstrói a conversa a partir das etapas já feitas (permite retomar depois da autorização). */
function historyMessages(run: RunRow): AiChatMessage[] {
  const msgs: AiChatMessage[] = [{ role: "user", content: run.goal }];
  for (const s of [...run.steps].sort((a, b) => a.index - b.index)) {
    if (!s.toolName) continue;
    const args = resultText(s.input);
    if (s.kind === "TOOL" || s.kind === "APPROVAL" || s.kind === "DELIVERABLE") {
      if (s.status === "AWAITING_APPROVAL") continue;
      msgs.push({ role: "assistant", content: `[tool_call:${s.toolName}] ${args}` });
      const out =
        s.status === "REJECTED"
          ? { rejected: true, note: "O usuário NÃO autorizou esta ação. Não tente de novo; siga sem ela." }
          : s.output;
      msgs.push({ role: "user", content: `[tool_result:${s.toolName}]\n${resultText(out)}` });
    }
  }
  return msgs;
}

function countUsage(steps: RunRow["steps"]) {
  let toolsExecuted = 0;
  let deliverables = 0;
  for (const s of steps) {
    const done = s.status === "DONE" || s.status === "APPROVED";
    if (!done || !s.toolName) continue;
    if (s.kind === "DELIVERABLE") deliverables++;
    else toolsExecuted++;
  }
  return { toolsExecuted, deliverables };
}

async function addStep(runId: string, data: Omit<Prisma.AgentStepUncheckedCreateInput, "runId" | "index">) {
  const last = await prisma.agentStep.findFirst({ where: { runId }, orderBy: { index: "desc" }, select: { index: true } });
  return prisma.agentStep.create({ data: { ...data, runId, index: (last?.index ?? -1) + 1 } });
}

async function finishRun(run: RunRow, status: "COMPLETED" | "FAILED" | "CANCELLED", extra: { answer?: string; error?: string }) {
  const steps = await prisma.agentStep.findMany({ where: { runId: run.id } });
  const settings = await getAgentSettings();
  const charged =
    run.scope === "USER"
      ? chargeForRun(settings, { ...countUsage(steps), failed: status !== "COMPLETED" }, run.creditsReserved)
      : 0;
  const updated = await prisma.agentRun.update({
    where: { id: run.id },
    data: { status, answer: extra.answer ?? run.answer, error: extra.error ?? null, creditsCharged: charged, finishedAt: new Date() },
  });
  if (run.scope === "USER" && run.creditsReserved > 0) {
    await settleAgentCredits({ userId: run.userId, runId: run.id, reserved: run.creditsReserved, charged });
  }
  return updated;
}

async function recordUsage(run: RunRow, role: string, model: string, inputTokens: number, outputTokens: number, ok: boolean) {
  const cost = estimateOpenAiCostUsd({ model, inputTokens, outputTokens });
  await prisma.agentRun.update({
    where: { id: run.id },
    data: { model, inputTokens: { increment: inputTokens }, outputTokens: { increment: outputTokens }, costUsd: { increment: cost } },
  });
  await prisma.aIUsage
    .create({
      data: {
        userId: run.userId,
        role,
        module: run.scope === "CORPORATE" ? "agent-corporate" : "agent",
        model,
        inputTokens,
        outputTokens,
        estimatedCost: cost,
        requestId: run.id,
        success: ok,
      },
    })
    .catch(() => undefined);
}

async function executeTool(tool: AgentToolDef, ctx: AgentToolContext, params: Record<string, unknown>) {
  const started = Date.now();
  try {
    const out = await tool.execute(ctx, params);
    const failed = Boolean(out && typeof out === "object" && (out as { ok?: unknown }).ok === false);
    return { ok: !failed, output: redactForLog(out), latencyMs: Date.now() - started };
  } catch (e) {
    return { ok: false, output: { ok: false, error: e instanceof Error ? e.message.slice(0, 300) : "TOOL_ERROR" }, latencyMs: Date.now() - started };
  }
}

function ctxFor(run: RunRow, role: UserRole, confirmed: boolean): AgentToolContext {
  return {
    userId: run.userId,
    role,
    locale: normalizeLocale(run.locale) as AiLocale,
    runId: run.id,
    scope: run.scope,
    department: isAgentDepartment(run.department) ? run.department : null,
    confirmed,
  };
}

/** Laço do agente: pensa → usa ferramentas → (pausa para autorização) → responde. */
export async function continueAgentRun(runId: string, role: UserRole) {
  const settings = await getAgentSettings();
  let run = await prisma.agentRun.findUniqueOrThrow({ where: { id: runId }, include: { steps: true } });
  if (run.status !== "RUNNING") return run;

  const tools = await buildAgentToolset({ ctx: ctxFor(run, role, false), settings });
  const byName = new Map(tools.map((t) => [t.name, t]));
  const system: AiChatMessage = {
    role: "system",
    content: agentSystemPrompt({ scope: run.scope, department: ctxFor(run, role, false).department, locale: normalizeLocale(run.locale) }),
  };
  const model = resolveEnterpriseModel("tools");

  try {
    for (;;) {
      run = await prisma.agentRun.findUniqueOrThrow({ where: { id: runId }, include: { steps: true } });
      if (run.status !== "RUNNING") return run;
      const used = run.steps.filter((s) => s.kind !== "ANSWER").length;
      const exhausted = used >= settings.maxStepsPerRun;

      const gen = await enterpriseGenerate({
        messages: [
          system,
          ...historyMessages(run),
          ...(exhausted
            ? [{ role: "user" as const, content: "Limite de passos atingido. Responda agora com o resultado do que foi feito, sem usar ferramentas." }]
            : []),
        ],
        model,
        tools: exhausted ? undefined : (toolSchemas(tools) as never),
        purpose: "tools",
        temperature: 0.3,
        maxTokens: 1500,
      });
      await recordUsage(run, role, gen.model, gen.usage.promptTokens, gen.usage.completionTokens, true);

      if (!gen.toolCalls.length || exhausted) {
        const answer = gen.content?.trim() || "Tarefa concluída.";
        await addStep(run.id, { kind: "ANSWER", status: "DONE", title: "answer", output: { text: answer } });
        return finishRun(run, "COMPLETED", { answer });
      }

      for (const call of gen.toolCalls.slice(0, MAX_TOOLS_PER_ROUND)) {
        const tool = byName.get(call.name);
        const params = (call.arguments ?? {}) as Record<string, unknown>;
        if (!tool) {
          await addStep(run.id, {
            kind: "TOOL",
            status: "FAILED",
            toolName: call.name,
            title: call.name,
            input: redactForLog(params) as Prisma.InputJsonValue,
            output: { ok: false, error: "TOOL_NOT_ALLOWED" },
          });
          continue;
        }
        if (tool.sensitive) {
          await addStep(run.id, {
            kind: "APPROVAL",
            status: "AWAITING_APPROVAL",
            toolName: tool.name,
            title: tool.description.slice(0, 200),
            sensitive: true,
            input: redactForLog(params) as Prisma.InputJsonValue,
          });
          await prisma.agentRun.update({ where: { id: run.id }, data: { status: "AWAITING_APPROVAL" } });
          await writeAiAuditLog({
            userId: run.userId,
            role,
            module: "agent",
            action: `tool:${tool.name}`,
            entityType: "AgentRun",
            entityId: run.id,
            decision: "CONFIRM_REQUIRED",
          });
          return prisma.agentRun.findUniqueOrThrow({ where: { id: run.id }, include: { steps: true } });
        }
        const res = await executeTool(tool, ctxFor(run, role, false), params);
        await addStep(run.id, {
          kind: tool.deliverable ? "DELIVERABLE" : "TOOL",
          status: res.ok ? "DONE" : "FAILED",
          toolName: tool.name,
          title: tool.description.slice(0, 200),
          input: redactForLog(params) as Prisma.InputJsonValue,
          output: res.output as Prisma.InputJsonValue,
          latencyMs: res.latencyMs,
        });
      }
    }
  } catch (e) {
    const message = e instanceof Error ? e.message.slice(0, 300) : "AGENT_ERROR";
    await addStep(run.id, { kind: "ERROR", status: "FAILED", title: "error", output: { error: message } }).catch(() => undefined);
    return finishRun(run, "FAILED", { error: message });
  }
}

/** Autoriza ou recusa uma ação sensível. Só quem pediu a tarefa decide. Depois, chame continueAgentRun. */
export async function decideAgentStep(input: { runId: string; stepId: string; userId: string; role: UserRole; approve: boolean }) {
  const run = await prisma.agentRun.findUnique({ where: { id: input.runId }, include: { steps: true } });
  if (!run || run.userId !== input.userId) throw new AgentError("NOT_FOUND", "Tarefa não encontrada.", 404);
  if (run.status !== "AWAITING_APPROVAL") throw new AgentError("NOT_AWAITING", "Esta tarefa não espera autorização.", 409);
  const step = run.steps.find((s) => s.id === input.stepId);
  if (!step || step.status !== "AWAITING_APPROVAL" || !step.toolName) throw new AgentError("NOT_AWAITING", "Etapa não espera autorização.", 409);

  // Reivindica a etapa de forma atômica (dois cliques não executam duas vezes)
  const claimed = await prisma.agentStep.updateMany({
    where: { id: step.id, status: "AWAITING_APPROVAL" },
    data: { status: input.approve ? "APPROVED" : "REJECTED", decidedById: input.userId, decidedAt: new Date() },
  });
  if (claimed.count !== 1) throw new AgentError("NOT_AWAITING", "Etapa já decidida.", 409);

  await writeAiAuditLog({
    userId: input.userId,
    role: input.role,
    module: "agent",
    action: `tool:${step.toolName}`,
    entityType: "AgentStep",
    entityId: step.id,
    decision: input.approve ? "EXECUTED" : "DENY",
    metadata: { runId: run.id, userDecision: input.approve ? "approve" : "reject" },
  });

  if (input.approve) {
    const settings = await getAgentSettings();
    const tools = await buildAgentToolset({ ctx: ctxFor(run, input.role, true), settings });
    const tool = tools.find((t) => t.name === step.toolName);
    const res = tool
      ? await executeTool(tool, ctxFor(run, input.role, true), (step.input ?? {}) as Record<string, unknown>)
      : { ok: false, output: { ok: false, error: "TOOL_NOT_ALLOWED" }, latencyMs: 0 };
    await prisma.agentStep.update({
      where: { id: step.id },
      data: { status: res.ok ? "APPROVED" : "FAILED", output: res.output as Prisma.InputJsonValue, latencyMs: res.latencyMs },
    });
  }

  await prisma.agentRun.update({ where: { id: run.id }, data: { status: "RUNNING" } });
  return run.id;
}

export async function cancelAgentRun(input: { runId: string; userId: string }) {
  const run = await prisma.agentRun.findUnique({ where: { id: input.runId }, include: { steps: true } });
  if (!run || run.userId !== input.userId) throw new AgentError("NOT_FOUND", "Tarefa não encontrada.", 404);
  if (run.status !== "RUNNING" && run.status !== "AWAITING_APPROVAL") return run;
  await prisma.agentStep.updateMany({ where: { runId: run.id, status: "AWAITING_APPROVAL" }, data: { status: "REJECTED", decidedById: input.userId, decidedAt: new Date() } });
  return finishRun(run, "CANCELLED", {});
}

const STALE_RUN_MS = 10 * 60_000;

/** Tarefa que parou no meio (ex.: tempo limite da função) vira FAILED e devolve a sobra dos créditos. */
async function expireIfStale(runId: string) {
  const run = await prisma.agentRun.findUnique({ where: { id: runId }, include: { steps: true } });
  if (run && run.status === "RUNNING" && Date.now() - run.updatedAt.getTime() > STALE_RUN_MS) {
    await finishRun(run, "FAILED", { error: "TIMEOUT" });
  }
}

export async function getAgentRunForUser(runId: string, userId: string) {
  await expireIfStale(runId).catch(() => undefined);
  const run = await prisma.agentRun.findUnique({
    where: { id: runId },
    include: { steps: { orderBy: { index: "asc" } }, deliverables: { select: { id: true, title: true, kind: true, createdAt: true } } },
  });
  if (!run || run.userId !== userId) return null;
  return run;
}

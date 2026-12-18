/**
 * Regras puras do EccoPet Agent (sem banco): departamentos, papéis,
 * configuração de governança, custo em créditos e orçamento.
 * Testado em policy.test.ts.
 */

export const AGENT_DEPARTMENTS = ["FINANCE", "COMMERCIAL", "ACCOUNTING", "IT", "OPERATIONS"] as const;
export type AgentDepartment = (typeof AGENT_DEPARTMENTS)[number];

export function isAgentDepartment(v: unknown): v is AgentDepartment {
  return typeof v === "string" && (AGENT_DEPARTMENTS as readonly string[]).includes(v);
}

export type AgentScopeName = "USER" | "CORPORATE";

/** Configuração editável pelo Admin (AgentSetting "default"). */
export type AgentSettings = {
  /** Liga/desliga o agente inteiro. */
  enabled: boolean;
  userAgentEnabled: boolean;
  corporateAgentEnabled: boolean;
  voiceEnabled: boolean;
  /** Créditos grátis por mês para cada usuário logado. */
  freeMonthlyCredits: number;
  /** Créditos extras por mês para quem tem o Plano EccoPet AI ativo. */
  planMonthlyCredits: number;
  /** Custo base de uma tarefa. */
  creditsPerRun: number;
  /** Custo de cada ferramenta executada. */
  creditsPerTool: number;
  /** Custo de cada entregável gerado. */
  creditsPerDeliverable: number;
  /** Passos máximos do agente por tarefa. */
  maxStepsPerRun: number;
  /** Teto de gasto OpenAI por mês (USD) — usuários. */
  monthlyUserBudgetUsd: number;
  /** Teto de gasto OpenAI por mês (USD) — corporativo. */
  monthlyCorporateBudgetUsd: number;
  /** Ferramentas desligadas pelo Admin (nome exato). */
  disabledTools: string[];
  /** Departamentos corporativos liberados. */
  departments: AgentDepartment[];
};

export const DEFAULT_AGENT_SETTINGS: AgentSettings = {
  enabled: true,
  userAgentEnabled: true,
  corporateAgentEnabled: true,
  voiceEnabled: true,
  freeMonthlyCredits: 20,
  planMonthlyCredits: 100,
  creditsPerRun: 1,
  creditsPerTool: 1,
  creditsPerDeliverable: 2,
  maxStepsPerRun: 6,
  monthlyUserBudgetUsd: 30,
  monthlyCorporateBudgetUsd: 50,
  disabledTools: [],
  departments: [...AGENT_DEPARTMENTS],
};

function int(v: unknown, def: number, min: number, max: number): number {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function num(v: unknown, def: number, min: number, max: number): number {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
}

function bool(v: unknown, def: boolean): boolean {
  return typeof v === "boolean" ? v : def;
}

/** Normaliza o JSON salvo (ou enviado pelo Admin) dentro de limites seguros. */
export function normalizeAgentSettings(raw: unknown): AgentSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_AGENT_SETTINGS;
  const departments = Array.isArray(r.departments)
    ? (r.departments.filter(isAgentDepartment) as AgentDepartment[])
    : d.departments;
  const disabledTools = Array.isArray(r.disabledTools)
    ? r.disabledTools.filter((t): t is string => typeof t === "string" && t.length <= 120).slice(0, 200)
    : d.disabledTools;
  return {
    enabled: bool(r.enabled, d.enabled),
    userAgentEnabled: bool(r.userAgentEnabled, d.userAgentEnabled),
    corporateAgentEnabled: bool(r.corporateAgentEnabled, d.corporateAgentEnabled),
    voiceEnabled: bool(r.voiceEnabled, d.voiceEnabled),
    freeMonthlyCredits: int(r.freeMonthlyCredits, d.freeMonthlyCredits, 0, 10_000),
    planMonthlyCredits: int(r.planMonthlyCredits, d.planMonthlyCredits, 0, 100_000),
    creditsPerRun: int(r.creditsPerRun, d.creditsPerRun, 0, 1000),
    creditsPerTool: int(r.creditsPerTool, d.creditsPerTool, 0, 1000),
    creditsPerDeliverable: int(r.creditsPerDeliverable, d.creditsPerDeliverable, 0, 1000),
    maxStepsPerRun: int(r.maxStepsPerRun, d.maxStepsPerRun, 1, 12),
    monthlyUserBudgetUsd: num(r.monthlyUserBudgetUsd, d.monthlyUserBudgetUsd, 0, 100_000),
    monthlyCorporateBudgetUsd: num(r.monthlyCorporateBudgetUsd, d.monthlyCorporateBudgetUsd, 0, 100_000),
    disabledTools,
    departments,
  };
}

const ADMIN_ROLES = new Set(["ADMIN"]);

/** Agente pessoal: qualquer usuário logado (cada um com as próprias permissões). */
export function canUseUserAgent(role: string | null | undefined): boolean {
  return Boolean(role);
}

/** Agente corporativo (/admin/agent): só ADMIN. */
export function canUseCorporateAgent(role: string | null | undefined): boolean {
  return Boolean(role && ADMIN_ROLES.has(role));
}

/** Teto de créditos que uma tarefa pode consumir (reservado no início). */
export function maxRunCredits(s: AgentSettings): number {
  return s.creditsPerRun + s.maxStepsPerRun * Math.max(s.creditsPerTool, s.creditsPerDeliverable);
}

/** Créditos efetivamente cobrados por uma tarefa, nunca acima do reservado. */
export function chargeForRun(
  s: AgentSettings,
  usage: { toolsExecuted: number; deliverables: number; failed: boolean },
  reserved: number
): number {
  if (usage.failed && usage.toolsExecuted === 0 && usage.deliverables === 0) return 0;
  const raw = s.creditsPerRun + usage.toolsExecuted * s.creditsPerTool + usage.deliverables * s.creditsPerDeliverable;
  return Math.max(0, Math.min(reserved, raw));
}

export function budgetExceeded(spentUsd: number, budgetUsd: number): boolean {
  return budgetUsd <= 0 ? true : spentUsd >= budgetUsd;
}

/** Chave mensal (America/Sao_Paulo) para concessões idempotentes. */
export function monthKeySaoPaulo(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" }).formatToParts(now);
  const y = parts.find((p) => p.type === "year")?.value ?? "0000";
  const m = parts.find((p) => p.type === "month")?.value ?? "00";
  return `${y}-${m}`;
}

/** Remove segredos óbvios antes de salvar parâmetros/resultados. */
export function redactForLog(value: unknown, depth = 0): unknown {
  if (depth > 5) return "[…]";
  if (typeof value === "string") return value.length > 4000 ? `${value.slice(0, 4000)}…` : value;
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => redactForLog(v, depth + 1));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = /key|secret|password|token|authorization|cpf|cnpj|card/i.test(k) ? "[redacted]" : redactForLog(v, depth + 1);
    }
    return out;
  }
  return value;
}

/** Bloqueia URLs de MCP que apontem para a rede interna (SSRF). */
export function isSafeMcpUrl(raw: string): boolean {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  if (u.protocol !== "https:") return false;
  if (u.username || u.password) return false;
  const h = u.hostname.toLowerCase();
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".internal") || h.endsWith(".local")) return false;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) {
    const [a, b] = h.split(".").map(Number);
    if (a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)) return false;
  }
  if (h.startsWith("[") || h.includes(":")) return false;
  return true;
}

export const MCP_SLUG_RE = /^[a-z0-9][a-z0-9-]{1,30}$/;
export const ENV_VAR_RE = /^AGENT_MCP_[A-Z0-9_]{1,60}$/;

/** Nome da ferramenta MCP exposta ao modelo. */
export function mcpToolName(slug: string, tool: string): string {
  return `mcp__${slug.replace(/-/g, "_")}__${tool.replace(/[^a-zA-Z0-9_]/g, "_")}`.slice(0, 64);
}

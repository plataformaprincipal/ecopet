import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { listBusinessTools } from "@/lib/ai/modules/tool-registry";
import { executeBusinessTool } from "@/lib/ai/modules/tool-executor";
import { personaForRole } from "@/lib/ai/modules/permission-checker";
import { AI_COMMERCE_PRODUCTS } from "@/lib/ai-commerce/catalog";
import { CORPORATE_TOOLS } from "./corporate-tools";
import { mcpCallTool, mcpListTools, type McpToolInfo } from "./mcp-client";
import { mcpToolName, type AgentDepartment, type AgentScopeName, type AgentSettings } from "./policy";
import type { AgentToolContext, AgentToolDef, AgentToolParameters } from "./types";

/** Ferramentas de negócio que só fazem sentido no navegador ou são caras demais para o agente. */
const EXCLUDED_BUSINESS_TOOLS = new Set(["request_client_action", "generate_image"]);

function businessTools(ctx: Pick<AgentToolContext, "role">): AgentToolDef[] {
  return listBusinessTools(ctx.role)
    .filter((t) => !EXCLUDED_BUSINESS_TOOLS.has(t.name))
    .map((t) => ({
      name: t.name,
      description: t.description,
      scope: "USER" as const,
      sensitive: !t.readOnly,
      parameters: t.parameters as AgentToolParameters,
      async execute(c: AgentToolContext, params: Record<string, unknown>) {
        const res = await executeBusinessTool(
          t.name,
          { userId: c.userId, role: c.role, persona: personaForRole(c.role), locale: c.locale, confirmed: c.confirmed },
          params
        );
        if (!res.ok) return { ok: false, error: res.error ?? "TOOL_ERROR" };
        return res.data;
      },
    }));
}

const createDocument: AgentToolDef = {
  name: "create_document",
  description:
    "Gera um entregável para o usuário baixar: relatório/plano em Markdown ou planilha em CSV. Use quando o pedido for um documento, relatório, checklist, plano ou tabela.",
  scope: "BOTH",
  sensitive: false,
  deliverable: true,
  parameters: {
    type: "object",
    properties: {
      title: { type: "string", description: "Título do documento" },
      format: { type: "string", enum: ["markdown", "csv"], description: "markdown (padrão) ou csv" },
      content: { type: "string", description: "Conteúdo completo do documento" },
    },
    required: ["title", "content"],
  },
  async execute(ctx, p) {
    const title = String(p.title ?? "").trim().slice(0, 160) || "Documento";
    const content = String(p.content ?? "").slice(0, 200_000);
    if (!content.trim()) return { ok: false, error: "Conteúdo vazio." };
    const kind = p.format === "csv" ? "csv" : "markdown";
    const doc = await prisma.agentDeliverable.create({ data: { runId: ctx.runId, userId: ctx.userId, kind, title, content } });
    return { ok: true, deliverableId: doc.id, title, kind, downloadUrl: `/api/agent/deliverables/${doc.id}` };
  },
};

/** Saúde do pet fica com o Dr. Ecco: o agente encaminha, não duplica o especialista. */
const drEccoHandoff: AgentToolDef = {
  name: "open_dr_ecco",
  description:
    "Para qualquer dúvida de saúde, sintoma, exame, vacina, nutrição ou comportamento do pet: lista as ferramentas do Dr. Ecco (EccoPet AI) com o link de cada uma. Nunca diagnostique; encaminhe.",
  scope: "USER",
  sensitive: false,
  parameters: { type: "object", properties: { topic: { type: "string", description: "Assunto (ex.: vacina, exame, peso)" } } },
  async execute(_ctx, p) {
    const topic = String(p.topic ?? "").toLowerCase();
    const list = AI_COMMERCE_PRODUCTS.map((d) => ({ name: d.name, href: d.href, description: d.shortDescription, category: d.category }));
    const match = topic
      ? list.filter((d) => `${d.name} ${d.description} ${d.category}`.toLowerCase().includes(topic))
      : [];
    return { recommended: match.slice(0, 3), all: list, hub: "/eccopet" };
  },
};

type McpRow = Prisma.AgentMcpServerGetPayload<object>;

function jsonArray(v: Prisma.JsonValue | null): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

function serverVisible(s: McpRow, scope: AgentScopeName, department: AgentDepartment | null) {
  if (!s.enabled) return false;
  if (s.scope !== "BOTH" && s.scope !== scope) return false;
  const depts = jsonArray(s.departments);
  if (scope === "CORPORATE" && depts.length && (!department || !depts.includes(department))) return false;
  return true;
}

const TOOL_CACHE_MS = 10 * 60_000;

/** Lista (com cache de 10 min no banco) as ferramentas de um servidor MCP. */
export async function refreshMcpTools(s: McpRow, force = false): Promise<McpToolInfo[]> {
  if (!force && s.toolCache && s.toolCacheAt && Date.now() - s.toolCacheAt.getTime() < TOOL_CACHE_MS) {
    return s.toolCache as unknown as McpToolInfo[];
  }
  const tools = await mcpListTools({ url: s.url, authEnvVar: s.authEnvVar });
  await prisma.agentMcpServer.update({
    where: { id: s.id },
    data: { toolCache: tools as unknown as Prisma.InputJsonValue, toolCacheAt: new Date() },
  });
  return tools;
}

function toParams(schema: Record<string, unknown> | undefined): AgentToolParameters {
  const props = (schema?.properties ?? {}) as AgentToolParameters["properties"];
  const required = Array.isArray(schema?.required) ? (schema!.required as string[]) : undefined;
  return { type: "object", properties: props, ...(required ? { required } : {}) };
}

async function mcpTools(scope: AgentScopeName, department: AgentDepartment | null): Promise<AgentToolDef[]> {
  let servers: McpRow[] = [];
  try {
    servers = await prisma.agentMcpServer.findMany({ where: { enabled: true } });
  } catch {
    return [];
  }
  const out: AgentToolDef[] = [];
  for (const s of servers.filter((x) => serverVisible(x, scope, department))) {
    let tools: McpToolInfo[] = [];
    try {
      tools = await refreshMcpTools(s);
    } catch {
      continue; // servidor fora do ar não derruba o agente
    }
    const allowed = jsonArray(s.allowedTools);
    const safe = new Set(jsonArray(s.safeTools));
    for (const t of tools) {
      if (allowed.length && !allowed.includes(t.name)) continue;
      out.push({
        name: mcpToolName(s.slug, t.name),
        description: `[${s.name}] ${t.description ?? t.name}`.slice(0, 600),
        scope,
        sensitive: !safe.has(t.name),
        parameters: toParams(t.inputSchema),
        async execute(_ctx, params) {
          return mcpCallTool({ url: s.url, authEnvVar: s.authEnvVar }, t.name, params);
        },
      });
    }
  }
  return out;
}

/** Catálogo de ferramentas de uma tarefa, já filtrado por escopo, departamento, papel e governança. */
export async function buildAgentToolset(input: {
  ctx: Pick<AgentToolContext, "role" | "scope" | "department">;
  settings: AgentSettings;
}): Promise<AgentToolDef[]> {
  const { scope, department } = input.ctx;
  const base: AgentToolDef[] =
    scope === "CORPORATE"
      ? CORPORATE_TOOLS.filter((t) => !t.departments?.length || (department && t.departments.includes(department)))
      : [...businessTools(input.ctx), drEccoHandoff];
  const all = [...base, createDocument, ...(await mcpTools(scope, department))];
  const disabled = new Set(input.settings.disabledTools);
  return all.filter((t) => !disabled.has(t.name));
}

/** Nomes estáticos (sem MCP) para o painel de governança. */
export function staticAgentToolCatalog() {
  const fake = { role: "CLIENT" as never };
  const user = [...businessTools(fake), drEccoHandoff, createDocument].map((t) => ({ name: t.name, scope: "USER", sensitive: t.sensitive, description: t.description }));
  const corp = [...CORPORATE_TOOLS, createDocument].map((t) => ({
    name: t.name,
    scope: "CORPORATE",
    sensitive: t.sensitive,
    description: t.description,
    departments: t.departments ?? [],
  }));
  return { user, corporate: corp };
}

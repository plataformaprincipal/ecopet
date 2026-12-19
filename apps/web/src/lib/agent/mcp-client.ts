import "server-only";
import { ENV_VAR_RE, isSafeMcpUrl } from "./policy";

/**
 * Cliente MCP mínimo (transporte Streamable HTTP, JSON-RPC 2.0).
 * Só fala com servidores que o Admin cadastrou; o token vem de uma variável
 * de ambiente AGENT_MCP_* (nunca do banco nem do modelo).
 */

export type McpServerConfig = { url: string; authEnvVar?: string | null };
export type McpToolInfo = { name: string; description?: string; inputSchema?: Record<string, unknown> };

const PROTOCOL_VERSION = "2025-06-18";
const TIMEOUT_MS = 15_000;
const MAX_BYTES = 1_000_000;

export class McpError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

function authHeader(cfg: McpServerConfig): Record<string, string> {
  if (!cfg.authEnvVar) return {};
  if (!ENV_VAR_RE.test(cfg.authEnvVar)) throw new McpError("MCP_BAD_ENV", "Variável de autenticação inválida.");
  const token = process.env[cfg.authEnvVar]?.trim();
  if (!token) throw new McpError("MCP_NO_TOKEN", `Variável ${cfg.authEnvVar} não configurada no servidor.`);
  return { Authorization: `Bearer ${token}` };
}

function parseBody(text: string, id: number): unknown {
  const trimmed = text.trim();
  if (trimmed.startsWith("{")) return JSON.parse(trimmed);
  // text/event-stream: pega o evento cuja resposta tem o nosso id
  for (const block of trimmed.split(/\n\n+/)) {
    const data = block
      .split("\n")
      .filter((l) => l.startsWith("data:"))
      .map((l) => l.slice(5).trim())
      .join("");
    if (!data) continue;
    try {
      const msg = JSON.parse(data) as { id?: number };
      if (msg.id === id) return msg;
    } catch {
      /* ignora eventos não JSON */
    }
  }
  throw new McpError("MCP_BAD_RESPONSE", "Resposta MCP sem resultado.");
}

async function rpc(cfg: McpServerConfig, session: string | null, method: string, params: unknown, id: number | null) {
  if (!isSafeMcpUrl(cfg.url)) throw new McpError("MCP_UNSAFE_URL", "URL do servidor MCP não permitida.");
  const res = await fetch(cfg.url, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": PROTOCOL_VERSION,
      ...(session ? { "Mcp-Session-Id": session } : {}),
      ...authHeader(cfg),
    },
    body: JSON.stringify(id === null ? { jsonrpc: "2.0", method, params } : { jsonrpc: "2.0", id, method, params }),
  });
  if (id === null) return { session, result: null };
  if (!res.ok) throw new McpError("MCP_HTTP_" + res.status, `Servidor MCP respondeu ${res.status}.`);
  const text = await res.text();
  if (text.length > MAX_BYTES) throw new McpError("MCP_TOO_LARGE", "Resposta MCP grande demais.");
  const msg = parseBody(text, id) as { result?: unknown; error?: { message?: string } };
  if (msg.error) throw new McpError("MCP_RPC_ERROR", String(msg.error.message ?? "Erro MCP"));
  return { session: res.headers.get("mcp-session-id") ?? session, result: msg.result };
}

async function open(cfg: McpServerConfig) {
  const init = await rpc(
    cfg,
    null,
    "initialize",
    { protocolVersion: PROTOCOL_VERSION, capabilities: {}, clientInfo: { name: "eccopet-agent", version: "1.0.0" } },
    1
  );
  await rpc(cfg, init.session, "notifications/initialized", {}, null).catch(() => undefined);
  return init.session;
}

export async function mcpListTools(cfg: McpServerConfig): Promise<McpToolInfo[]> {
  const session = await open(cfg);
  const { result } = await rpc(cfg, session, "tools/list", {}, 2);
  const tools = (result as { tools?: McpToolInfo[] } | null)?.tools ?? [];
  return tools
    .filter((t) => typeof t?.name === "string")
    .slice(0, 100)
    .map((t) => ({ name: t.name, description: String(t.description ?? "").slice(0, 500), inputSchema: t.inputSchema }));
}

export async function mcpCallTool(cfg: McpServerConfig, name: string, args: Record<string, unknown>) {
  const session = await open(cfg);
  const { result } = await rpc(cfg, session, "tools/call", { name, arguments: args }, 3);
  const r = (result ?? {}) as { content?: Array<{ type?: string; text?: string }>; isError?: boolean; structuredContent?: unknown };
  const text = (r.content ?? [])
    .filter((c) => c?.type === "text" && typeof c.text === "string")
    .map((c) => c.text)
    .join("\n")
    .slice(0, 8000);
  return { ok: !r.isError, text, structured: r.structuredContent ?? null };
}

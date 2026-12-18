import { z } from "zod";
import { AGENT_DEPARTMENTS, ENV_VAR_RE, MCP_SLUG_RE, isSafeMcpUrl } from "./policy";

export const mcpServerSchema = z.object({
  slug: z.string().regex(MCP_SLUG_RE),
  name: z.string().trim().min(2).max(80),
  url: z.string().url().max(500).refine(isSafeMcpUrl, "URL precisa ser https pública"),
  authEnvVar: z.string().regex(ENV_VAR_RE, "Use uma variável AGENT_MCP_*").optional().nullable(),
  enabled: z.boolean().default(false),
  scope: z.enum(["USER", "CORPORATE", "BOTH"]).default("CORPORATE"),
  departments: z.array(z.enum(AGENT_DEPARTMENTS)).max(5).default([]),
  allowedTools: z.array(z.string().max(120)).max(100).default([]),
  safeTools: z.array(z.string().max(120)).max(100).default([]),
});

export function publicServer(s: { authEnvVar: string | null; toolCache: unknown } & Record<string, unknown>) {
  return {
    ...s,
    authConfigured: s.authEnvVar ? Boolean(process.env[s.authEnvVar]?.trim()) : null,
    tools: Array.isArray(s.toolCache) ? (s.toolCache as Array<{ name: string; description?: string }>).map((t) => ({ name: t.name, description: t.description })) : [],
    toolCache: undefined,
  };
}


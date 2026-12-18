import type { UserRole } from "@prisma/client";
import type { AiLocale } from "@/lib/ai/ai-config";
import type { AgentDepartment, AgentScopeName } from "./policy";

export type AgentToolContext = {
  userId: string;
  role: UserRole;
  locale: AiLocale;
  runId: string;
  scope: AgentScopeName;
  department: AgentDepartment | null;
  /** true só quando o usuário autorizou explicitamente esta ação. */
  confirmed: boolean;
};

export type AgentToolParameters = {
  type: "object";
  properties: Record<string, { type: string; description?: string; enum?: string[] }>;
  required?: string[];
};

export type AgentToolDef = {
  name: string;
  description: string;
  scope: AgentScopeName | "BOTH";
  /** Departamentos (corporativo) que enxergam a ferramenta. Vazio = todos. */
  departments?: AgentDepartment[];
  /** Ação sensível: só roda depois da autorização do usuário. */
  sensitive: boolean;
  /** Entregável (cobra créditos de entregável). */
  deliverable?: boolean;
  parameters: AgentToolParameters;
  execute: (ctx: AgentToolContext, params: Record<string, unknown>) => Promise<unknown>;
};

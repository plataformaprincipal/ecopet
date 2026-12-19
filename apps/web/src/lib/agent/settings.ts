import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isMissingTable } from "@/lib/monetization/registry";
import { DEFAULT_AGENT_SETTINGS, normalizeAgentSettings, type AgentSettings } from "./policy";

const KEY = "default";
let cache: { at: number; value: AgentSettings } | null = null;
const TTL_MS = 30_000;

/** Lê a governança do agente (cache 30 s). Banco indisponível/sem migração → padrão. */
export async function getAgentSettings(fresh = false): Promise<AgentSettings> {
  if (!fresh && cache && Date.now() - cache.at < TTL_MS) return cache.value;
  try {
    const row = await prisma.agentSetting.findUnique({ where: { key: KEY } });
    const value = normalizeAgentSettings(row?.value ?? DEFAULT_AGENT_SETTINGS);
    cache = { at: Date.now(), value };
    return value;
  } catch (e) {
    if (!isMissingTable(e)) throw e;
    return DEFAULT_AGENT_SETTINGS;
  }
}

export async function updateAgentSettings(patch: unknown, actorId: string): Promise<AgentSettings> {
  const current = await getAgentSettings(true);
  const next = normalizeAgentSettings({ ...current, ...(patch && typeof patch === "object" ? patch : {}) });
  await prisma.agentSetting.upsert({
    where: { key: KEY },
    create: { key: KEY, value: next as unknown as Prisma.InputJsonValue, updatedById: actorId },
    update: { value: next as unknown as Prisma.InputJsonValue, updatedById: actorId },
  });
  cache = { at: Date.now(), value: next };
  return next;
}

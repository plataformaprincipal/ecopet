import "server-only";

import { prisma } from "@/lib/prisma";
import { writeIntegrationLog } from "@/lib/integrations/log";
import { writeAuditLog } from "@/lib/audit-log";
import { readEnv, hasRealEnv } from "@/lib/integrations/integration-config";
import {
  sanitizeSmokeError,
  smokeTestCloudinary,
  smokeTestOpenAi,
  smokeTestResend,
  smokeTestTalkjs,
  smokeTestTwilio,
  type SmokeTestResult,
} from "@/lib/integrations/integration-smoke-tests";

/**
 * ERP 4: Centro de TI. Cada verificação é real (consulta ao banco ou chamada de leitura ao serviço),
 * nunca mostra credencial, e cada execução fica gravada em PlatformIntegrationLog (integrationName "it_center").
 * Os testes de integração já existentes (OpenAI, Resend, Cloudinary, TalkJS, Twilio) são reaproveitados.
 */

export type CheckStatus = "OK" | "WARN" | "ERROR" | "NOT_CONFIGURED";
export type CheckResult = {
  id: string;
  status: CheckStatus;
  /** Chave de tradução (erp.it.s.<chave>) do resumo. */
  summaryKey: string;
  /** Detalhe técnico do provedor (testes reaproveitados), quando houver. */
  detail?: string;
  facts: Record<string, string | number | boolean | null>;
  durationMs: number;
  checkedAt: string;
};

type CheckOut = Omit<CheckResult, "id" | "durationMs" | "checkedAt">;
type Check = { id: string; run: () => Promise<CheckOut> };

const H = 3_600_000;

async function timedFetch(url: string, init: RequestInit = {}, ms = 8000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctl.signal, cache: "no-store" });
  } finally {
    clearTimeout(t);
  }
}

export function fromSmoke(r: SmokeTestResult): Omit<CheckResult, "id" | "durationMs" | "checkedAt"> {
  const status: CheckStatus = r.ok
    ? "OK"
    : r.code === "NOT_CONFIGURED" || r.code === "DISABLED"
      ? "NOT_CONFIGURED"
      : "ERROR";
  return {
    status,
    summaryKey: `smoke.${status}`,
    detail: r.message ?? r.code,
    facts: {
      mode: r.mode ?? null,
      code: r.code,
      missing: r.missingVariables?.length ? r.missingVariables.join(", ") : null,
    },
  };
}

/** Status do cron a partir da última execução registrada e da cadência esperada. */
export function cronStatus(lastAt: Date | null, lastStatus: string | null, maxAgeHours: number, now = Date.now()): CheckStatus {
  if (!lastAt) return "WARN";
  if (lastStatus !== "OK") return "ERROR";
  return now - lastAt.getTime() > maxAgeHours * H ? "WARN" : "OK";
}

const CHECKS: Check[] = [
  {
    id: "database",
    run: async (): Promise<CheckOut> => {
      const t0 = Date.now();
      await prisma.$queryRaw`SELECT 1`;
      const latencyMs = Date.now() - t0;
      const [mig] = await prisma.$queryRaw<Array<{ total: bigint; failed: bigint; last: string | null; lastAt: Date | null }>>`
        SELECT count(*) AS total,
               count(*) FILTER (WHERE finished_at IS NULL AND rolled_back_at IS NULL) AS failed,
               (SELECT migration_name FROM "_prisma_migrations" ORDER BY started_at DESC LIMIT 1) AS last,
               max(finished_at) AS "lastAt"
        FROM "_prisma_migrations"`;
      const [sec] = await prisma.$queryRaw<Array<{ no_rls: bigint; public_grants: bigint }>>`
        SELECT
          (SELECT count(*) FROM pg_tables t JOIN pg_class c ON c.relname = t.tablename AND c.relnamespace = 'public'::regnamespace
            WHERE t.schemaname = 'public' AND NOT c.relrowsecurity) AS no_rls,
          (SELECT count(*) FROM information_schema.role_table_grants
            WHERE table_schema = 'public' AND grantee IN ('anon', 'authenticated')) AS public_grants`;
      const failed = Number(mig?.failed ?? 0);
      const noRls = Number(sec?.no_rls ?? 0);
      const grants = Number(sec?.public_grants ?? 0);
      const status: CheckStatus = failed > 0 || grants > 0 ? "ERROR" : noRls > 0 || latencyMs > 1500 ? "WARN" : "OK";
      return {
        status,
        summaryKey:
          status === "OK" ? "db.ok" : grants > 0 ? "db.publicGrants" : failed > 0 ? "db.failedMigration" : "db.warn",
        facts: {
          latencyMs,
          migrations: Number(mig?.total ?? 0),
          failedMigrations: failed,
          lastMigration: mig?.last ?? null,
          tablesWithoutRls: noRls,
          publicGrants: grants,
        },
      };
    },
  },
  {
    id: "deploy",
    run: async (): Promise<CheckOut> => {
      const sha = readEnv("VERCEL_GIT_COMMIT_SHA") ?? null;
      const owner = readEnv("VERCEL_GIT_REPO_OWNER") ?? null;
      const slug = readEnv("VERCEL_GIT_REPO_SLUG") ?? null;
      const env = readEnv("VERCEL_ENV") ?? process.env.NODE_ENV ?? null;
      if (!sha || !owner || !slug) {
        return { status: "NOT_CONFIGURED", summaryKey: "deploy.none", facts: { env } };
      }
      const branch = readEnv("VERCEL_GIT_COMMIT_REF") ?? "main";
      let head: string | null = null;
      try {
        const res = await timedFetch(`https://api.github.com/repos/${owner}/${slug}/commits/${encodeURIComponent(branch)}`, {
          headers: { Accept: "application/vnd.github+json", "User-Agent": "eccopet-it-center" },
        });
        if (res.ok) head = ((await res.json()) as { sha?: string }).sha ?? null;
      } catch {
        head = null;
      }
      const upToDate = head ? head === sha : null;
      return {
        status: head === null ? "WARN" : upToDate ? "OK" : "WARN",
        summaryKey: head === null ? "deploy.githubUnavailable" : upToDate ? "deploy.upToDate" : "deploy.behind",
        facts: { env, branch, deployedCommit: sha.slice(0, 7), branchHead: head ? head.slice(0, 7) : null, region: readEnv("VERCEL_REGION") ?? null },
      };
    },
  },
  {
    id: "mercado_pago",
    run: async (): Promise<CheckOut> => {
      if (!hasRealEnv("MERCADO_PAGO_ACCESS_TOKEN")) {
        return { status: "NOT_CONFIGURED", summaryKey: "mp.notConfigured", facts: {} };
      }
      const token = readEnv("MERCADO_PAGO_ACCESS_TOKEN") ?? "";
      const res = await timedFetch("https://api.mercadopago.com/users/me", { headers: { Authorization: `Bearer ${token}` } });
      const live = !token.startsWith("TEST-");
      return {
        status: res.ok ? "OK" : "ERROR",
        summaryKey: res.ok ? "mp.ok" : "mp.error",
        facts: { httpStatus: res.status, mode: live ? "produção" : "teste" },
      };
    },
  },
  {
    id: "webhooks",
    run: async (): Promise<CheckOut> => {
      const since = new Date(Date.now() - 24 * H);
      const [groups, invalidSig, last, legacyFailed] = await Promise.all([
        prisma.mpWebhookEvent.groupBy({ by: ["processingStatus"], where: { receivedAt: { gte: since } }, _count: { _all: true } }),
        prisma.mpWebhookEvent.count({ where: { receivedAt: { gte: since }, signatureValid: false } }),
        prisma.mpWebhookEvent.findFirst({ orderBy: { receivedAt: "desc" }, select: { receivedAt: true } }),
        prisma.webhookEvent.count({ where: { status: "FAILED", createdAt: { gte: since } } }),
      ]);
      const by = Object.fromEntries(groups.map((g) => [g.processingStatus, g._count._all]));
      const failed = (by.FAILED ?? 0) + (by.DEAD_LETTER ?? 0) + legacyFailed;
      const total = groups.reduce((s, g) => s + g._count._all, 0);
      return {
        status: failed > 0 ? "ERROR" : invalidSig > 0 || (by.RETRY_PENDING ?? 0) > 0 ? "WARN" : "OK",
        summaryKey: failed > 0 ? "webhooks.failed" : total === 0 ? "webhooks.none" : "webhooks.ok",
        facts: {
          received24h: total,
          processed: by.PROCESSED ?? 0,
          retryPending: by.RETRY_PENDING ?? 0,
          failed,
          invalidSignature: invalidSig,
          lastReceivedAt: last?.receivedAt.toISOString() ?? null,
        },
      };
    },
  },
  {
    id: "jobs",
    run: async (): Promise<CheckOut> => {
      const [pending, failed, oldest] = await Promise.all([
        prisma.jobQueue.count({ where: { status: { in: ["PENDING", "RETRYING"] } } }),
        prisma.jobQueue.count({ where: { status: "FAILED", updatedAt: { gte: new Date(Date.now() - 24 * H) } } }),
        prisma.jobQueue.findFirst({ where: { status: { in: ["PENDING", "RETRYING"] } }, orderBy: { scheduledAt: "asc" }, select: { scheduledAt: true } }),
      ]);
      const oldestHours = oldest ? Math.round((Date.now() - oldest.scheduledAt.getTime()) / H) : null;
      return {
        status: failed > 0 ? "ERROR" : oldestHours !== null && oldestHours > 6 ? "WARN" : "OK",
        summaryKey: failed > 0 ? "jobs.failed" : oldestHours !== null && oldestHours > 6 ? "jobs.stale" : "jobs.ok",
        facts: { pending, failed24h: failed, oldestPendingHours: oldestHours },
      };
    },
  },
  {
    id: "crons",
    run: async (): Promise<CheckOut> => {
      const expected = [
        { action: "payment-alerts", maxAgeHours: 8 },
        { action: "daily-automations", maxAgeHours: 14 },
        { action: "admin-invites", maxAgeHours: 1 },
        { action: "offers", maxAgeHours: 1 },
      ];
      const facts: CheckResult["facts"] = { cronSecret: hasRealEnv("CRON_SECRET") };
      let worst: CheckStatus = hasRealEnv("CRON_SECRET") ? "OK" : "ERROR";
      const rank = { OK: 0, NOT_CONFIGURED: 1, WARN: 2, ERROR: 3 } as const;
      for (const c of expected) {
        const last = await prisma.platformIntegrationLog.findFirst({
          where: { integrationName: "cron", action: c.action },
          orderBy: { createdAt: "desc" },
          select: { createdAt: true, status: true },
        });
        const st = cronStatus(last?.createdAt ?? null, last?.status ?? null, c.maxAgeHours);
        facts[`${c.action}`] = last ? `${last.status} ${last.createdAt.toISOString()}` : "sem registro ainda";
        if (rank[st] > rank[worst]) worst = st;
      }
      return {
        status: worst,
        summaryKey: worst === "OK" ? "crons.ok" : "crons.warn",
        facts,
      };
    },
  },
  {
    id: "backups",
    run: async (): Promise<CheckOut> => {
      const last = await prisma.backupJob.findFirst({ where: { status: "COMPLETED" }, orderBy: { completedAt: "desc" }, select: { completedAt: true, type: true } });
      return {
        status: last ? "OK" : "WARN",
        summaryKey: last ? "backups.ok" : "backups.none",
        facts: { lastBackupAt: last?.completedAt?.toISOString() ?? null, type: last?.type ?? null },
      };
    },
  },
  { id: "openai", run: async () => fromSmoke(await smokeTestOpenAi(null)) },
  { id: "resend", run: async () => fromSmoke(await smokeTestResend(null)) },
  { id: "cloudinary", run: async () => fromSmoke(await smokeTestCloudinary(null)) },
  { id: "talkjs", run: async () => fromSmoke(await smokeTestTalkjs(null)) },
  { id: "twilio", run: async () => fromSmoke(await smokeTestTwilio(null)) },
];

export const IT_CHECK_IDS = CHECKS.map((c) => c.id);

export async function runItChecks(actorId: string, only?: string[]) {
  const selected = only?.length ? CHECKS.filter((c) => only.includes(c.id)) : CHECKS;
  const results = await Promise.all(
    selected.map(async (c): Promise<CheckResult> => {
      const t0 = Date.now();
      try {
        const r = await c.run();
        return { id: c.id, ...r, durationMs: Date.now() - t0, checkedAt: new Date().toISOString() };
      } catch (e) {
        return {
          id: c.id,
          status: "ERROR",
          summaryKey: "exception",
          detail: sanitizeSmokeError(e),
          facts: {},
          durationMs: Date.now() - t0,
          checkedAt: new Date().toISOString(),
        };
      }
    })
  );
  for (const r of results) {
    await writeIntegrationLog({
      integrationName: "it_center",
      provider: r.id,
      action: "check",
      status: r.status,
      message: (r.detail ?? r.summaryKey).slice(0, 280),
      metadata: { ...r.facts, summaryKey: r.summaryKey, durationMs: r.durationMs },
    });
  }
  await writeAuditLog({
    actorId,
    action: "VIEW",
    module: "ti",
    resource: "it_center_check",
    entityAfter: results.map((r) => ({ id: r.id, status: r.status })),
    observation: `Centro de TI: ${results.length} verificações`,
  });
  return results;
}

/** Última execução gravada de cada verificação + histórico curto (para tendência). */
export async function latestItChecks() {
  const rows = await prisma.platformIntegrationLog.findMany({
    where: { integrationName: "it_center", action: "check" },
    orderBy: { createdAt: "desc" },
    take: IT_CHECK_IDS.length * 10,
    select: { provider: true, status: true, message: true, metadata: true, createdAt: true },
  });
  const latest: Record<string, (typeof rows)[number]> = {};
  const history: Record<string, Array<{ status: string; at: string }>> = {};
  for (const r of rows) {
    latest[r.provider] ??= r;
    (history[r.provider] ??= []).push({ status: r.status, at: r.createdAt.toISOString() });
  }
  return { latest, history };
}

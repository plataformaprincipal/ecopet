import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { allSkuProfiles, skuProfile } from "./classify";
import { checkTransition, stateAfterTest, type TransitionCheck } from "./lifecycle";
import type { Lifecycle, SkuProfile, SkuState, TestModality, TestResult } from "./types";

/** Tabela ainda não migrada → usa só a auditoria (estado padrão). */
export function isMissingTable(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && (e.code === "P2021" || e.code === "P2022");
}

type Row = Prisma.MonetizationSkuGetPayload<{ include: { testRuns: { take: 1; orderBy: { createdAt: "desc" } } } }>;

function merge(profile: SkuProfile, row: Row | null | undefined): SkuState {
  const last = row?.testRuns?.[0];
  return {
    ...profile,
    lifecycle: (row?.lifecycle as Lifecycle | undefined) ?? profile.defaultLifecycle,
    persisted: Boolean(row),
    approvedAt: row?.approvedAt?.toISOString() ?? null,
    approvedById: row?.approvedById ?? null,
    homologatedAt: row?.homologatedAt?.toISOString() ?? null,
    homologatedById: row?.homologatedById ?? null,
    notes: row?.notes ?? null,
    lastTest: last
      ? {
          id: last.id,
          result: last.result as TestResult,
          modality: last.modality as TestModality,
          createdAt: last.createdAt.toISOString(),
        }
      : null,
  };
}

const include = { testRuns: { take: 1, orderBy: { createdAt: "desc" as const } } };

export async function listSkuStates(): Promise<{ rows: SkuState[]; migrated: boolean }> {
  const profiles = allSkuProfiles();
  try {
    const rows = await prisma.monetizationSku.findMany({ include });
    const bySku = new Map(rows.map((r) => [r.sku, r]));
    return { rows: profiles.map((p) => merge(p, bySku.get(p.sku))), migrated: true };
  } catch (e) {
    if (!isMissingTable(e)) throw e;
    return { rows: profiles.map((p) => merge(p, null)), migrated: false };
  }
}

export async function getSkuState(sku: string): Promise<SkuState | null> {
  const profile = skuProfile(sku);
  if (!profile) return null;
  try {
    const row = await prisma.monetizationSku.findUnique({ where: { sku }, include });
    return merge(profile, row);
  } catch (e) {
    if (!isMissingTable(e)) throw e;
    return merge(profile, null);
  }
}

/** Cria a linha do SKU com o estado da auditoria, se ainda não existir. */
async function ensureRow(profile: SkuProfile) {
  return prisma.monetizationSku.upsert({
    where: { sku: profile.sku },
    update: {},
    create: {
      sku: profile.sku,
      lifecycle: profile.defaultLifecycle,
      executor: profile.executor,
      config: {
        integrations: profile.integrations,
        requirements: profile.requirements,
        deliverables: profile.deliverables,
        grandfathered: profile.grandfathered,
      },
      events: {
        create: {
          action: "SEEDED_FROM_AUDIT",
          toState: profile.defaultLifecycle,
          reason: "Estado inicial da auditoria de monetização (dez/2026).",
        },
      },
    },
  });
}

export class MonetizationError extends Error {
  constructor(
    public code: string,
    public status = 400
  ) {
    super(code);
  }
}

export async function transitionSku(params: {
  sku: string;
  to: Lifecycle;
  actorId: string;
  reason: string | null;
}): Promise<SkuState> {
  const profile = skuProfile(params.sku);
  if (!profile) throw new MonetizationError("SKU_UNKNOWN", 404);
  let row;
  try {
    row = await ensureRow(profile);
  } catch (e) {
    if (isMissingTable(e)) throw new MonetizationError("REGISTRY_NOT_MIGRATED", 503);
    throw e;
  }
  const last = await prisma.monetizationTestRun.findFirst({ where: { skuId: row.id }, orderBy: { createdAt: "desc" } });
  const from = row.lifecycle as Lifecycle;
  const check: TransitionCheck = checkTransition(from, params.to, {
    actorId: params.actorId,
    reason: params.reason,
    lastTestResult: (last?.result as TestResult | undefined) ?? null,
    lastTestAt: last?.createdAt ?? null,
    homologatedAt: row.homologatedAt,
    grandfathered: profile.grandfathered,
  });
  if (!check.ok) throw new MonetizationError(check.code, 409);

  const now = new Date();
  const approving = params.to === "ACTIVE";
  await prisma.monetizationSku.update({
    where: { id: row.id },
    data: {
      lifecycle: params.to,
      ...(approving ? { approvedAt: now, approvedById: params.actorId } : {}),
      ...(params.to === "SUSPENDED" || params.to === "DISCONTINUED" ? { approvedAt: null, approvedById: null } : {}),
      events: {
        create: {
          actorId: params.actorId,
          action: approving && from === "ACTIVE" ? "FORMAL_APPROVAL_GRANDFATHERED" : approving ? "APPROVED" : "TRANSITION",
          fromState: from,
          toState: params.to,
          reason: params.reason,
          evidence: last ? { lastTestRunId: last.id, lastTestResult: last.result, lastTestAt: last.createdAt.toISOString() } : Prisma.JsonNull,
        },
      },
    },
  });
  invalidateGateCache();
  return (await getSkuState(params.sku))!;
}

export async function recordTestRun(params: {
  sku: string;
  actorId: string;
  suite: string;
  modality: TestModality;
  result: TestResult;
  checks: unknown;
  durationMs: number;
}) {
  const profile = skuProfile(params.sku);
  if (!profile) throw new MonetizationError("SKU_UNKNOWN", 404);
  const row = await ensureRow(profile);
  const from = row.lifecycle as Lifecycle;
  const next = stateAfterTest(from, params.result);
  const run = await prisma.monetizationTestRun.create({
    data: {
      skuId: row.id,
      actorId: params.actorId,
      suite: params.suite,
      modality: params.modality,
      result: params.result,
      checks: params.checks as Prisma.InputJsonValue,
      durationMs: params.durationMs,
    },
  });
  await prisma.monetizationSku.update({
    where: { id: row.id },
    data: {
      lastTestRunId: run.id,
      ...(next !== from ? { lifecycle: next } : {}),
      ...(next === "HOMOLOGATED" ? { homologatedAt: new Date(), homologatedById: params.actorId } : {}),
      events: {
        create: {
          actorId: params.actorId,
          action: "TEST_RUN",
          fromState: from,
          toState: next,
          reason: `${params.suite}: ${params.result}`,
          evidence: { testRunId: run.id, modality: params.modality },
        },
      },
    },
  });
  invalidateGateCache();
  return { run, from, to: next };
}

export async function listSkuEvents(sku: string) {
  try {
    const row = await prisma.monetizationSku.findUnique({
      where: { sku },
      include: {
        events: { orderBy: { createdAt: "desc" }, take: 100 },
        testRuns: { orderBy: { createdAt: "desc" }, take: 30 },
      },
    });
    return { events: row?.events ?? [], testRuns: row?.testRuns ?? [] };
  } catch (e) {
    if (!isMissingTable(e)) throw e;
    return { events: [], testRuns: [] };
  }
}

// ── cache do gate ────────────────────────────────────────────────────────────
let gateCache: { at: number; states: Map<string, Lifecycle> } | null = null;
const GATE_TTL_MS = 30_000;

export function invalidateGateCache() {
  gateCache = null;
}

export async function lifecycleMap(): Promise<Map<string, Lifecycle>> {
  if (gateCache && Date.now() - gateCache.at < GATE_TTL_MS) return gateCache.states;
  const { rows } = await listSkuStates();
  const states = new Map(rows.map((r) => [r.sku, r.lifecycle]));
  gateCache = { at: Date.now(), states };
  return states;
}

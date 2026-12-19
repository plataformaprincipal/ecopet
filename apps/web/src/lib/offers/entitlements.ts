import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  API_PLAN_CALLS, API_PLAN_KEYS, FREE_STORAGE_GB, STORAGE_PERK_GB, planBenefits, planWindow, coveredByPlan,
  type PlanBenefits, type PlanFeature,
} from "./plans";

type Db = Prisma.TransactionClient;
export type ActivePlan = { purchaseId: string; benefits: PlanBenefits; startsAt: Date; endsAt: Date; window: { index: number; from: Date; to: Date } };

/** Compras vigentes agora (assinaturas, recursos, API). */
export async function activePurchases(userId: string, opts: { sku?: string; kind?: string; now?: Date; db?: Db } = {}) {
  const now = opts.now ?? new Date();
  return (opts.db ?? prisma).offerPurchase.findMany({
    where: {
      userId,
      status: "ACTIVE",
      ...(opts.sku ? { sku: opts.sku } : {}),
      ...(opts.kind ? { kind: opts.kind } : {}),
      startsAt: { lte: now },
      OR: [{ endsAt: null }, { endsAt: { gt: now } }],
    },
    orderBy: { startsAt: "asc" },
  });
}

/** Um plano por grupo (One, Pro, AI): vale o de maior franquia. */
export async function activePlans(userId: string, now = new Date(), db: Db = prisma): Promise<ActivePlan[]> {
  const rows = await activePurchases(userId, { kind: "PLAN", now, db });
  const best = new Map<string, ActivePlan>();
  for (const r of rows) {
    const benefits = planBenefits(r.sku);
    if (!benefits || !r.startsAt || !r.endsAt) continue;
    const cur = best.get(benefits.group);
    if (!cur || benefits.sku > cur.benefits.sku) {
      best.set(benefits.group, { purchaseId: r.id, benefits, startsAt: r.startsAt, endsAt: r.endsAt, window: planWindow(r.startsAt, now) });
    }
  }
  return [...best.values()];
}

export async function hasFeature(userId: string, feature: PlanFeature): Promise<boolean> {
  return (await activePlans(userId)).some((p) => p.benefits.features.includes(feature));
}

async function usedInWindow(plan: ActivePlan, what: "docs" | "ads", db: Db) {
  return db.offerPurchase.count({
    where: {
      planPurchaseId: plan.purchaseId,
      createdAt: { gte: plan.window.from, lt: plan.window.to },
      kind: what === "ads" ? "PLACEMENT" : { not: "PLACEMENT" },
      status: { notIn: ["CANCELLED"] },
    },
  });
}

/** Plano com saldo para cobrir a oferta sem cobrança, se houver. */
export async function planCovering(userId: string, sku: string, db: Db = prisma, now = new Date()): Promise<ActivePlan | null> {
  for (const plan of await activePlans(userId, now, db)) {
    const what = coveredByPlan(plan.benefits, sku);
    if (what && (await usedInWindow(plan, what, db)) < plan.benefits[what]) return plan;
  }
  return null;
}

/** Usos das 13 ferramentas do Dr. Ecco pelos planos da tabela. */
export const ENTITLEMENT_SOURCE_OFFER_PLAN = "OFFER_PLAN" as const;
export async function toolUsesLeft(userId: string, now = new Date(), db: Db = prisma) {
  const out: Array<{ plan: ActivePlan; remaining: number; allowance: number }> = [];
  const plans = (await activePlans(userId, now, db)).filter((p) => p.benefits.toolUses > 0);
  if (!plans.length) return out;
  // Uso não guarda de qual plano veio: distribui do menor para o maior saldo.
  const from = new Date(Math.min(...plans.map((p) => p.window.from.getTime())));
  const uses = await db.aIEntitlement.findMany({ where: { userId, source: ENTITLEMENT_SOURCE_OFFER_PLAN, createdAt: { gte: from } }, select: { expiresAt: true } });
  for (const plan of plans) {
    const used = uses.filter((u) => u.expiresAt?.getTime() === toolUseExpiry(plan).getTime()).length;
    out.push({ plan, allowance: plan.benefits.toolUses, remaining: Math.max(0, plan.benefits.toolUses - used) });
  }
  return out;
}
/** O uso vence com a janela do plano; serve também para atribuir o uso ao plano certo. */
export function toolUseExpiry(plan: ActivePlan): Date {
  return plan.window.to < plan.endsAt ? plan.window.to : plan.endsAt;
}

export async function usageSummary(userId: string) {
  const plans = await activePlans(userId);
  const tools = await toolUsesLeft(userId);
  return Promise.all(
    plans.map(async (p) => ({
      purchaseId: p.purchaseId,
      sku: p.benefits.sku,
      benefits: p.benefits,
      endsAt: p.endsAt,
      windowEndsAt: p.window.to,
      docsLeft: Math.max(0, p.benefits.docs - (await usedInWindow(p, "docs", prisma))),
      adsLeft: Math.max(0, p.benefits.ads - (await usedInWindow(p, "ads", prisma))),
      toolUsesLeft: tools.find((x) => x.plan.purchaseId === p.purchaseId)?.remaining ?? 0,
    }))
  );
}

export async function storageStatus(userId: string) {
  const [plans, perks, offer, docs] = await Promise.all([
    activePlans(userId),
    activePurchases(userId, { kind: "PERK" }),
    prisma.offerFile.aggregate({ where: { userId }, _sum: { sizeBytes: true } }),
    prisma.petDocument.aggregate({ where: { ownerId: userId, deletedAt: null }, _sum: { sizeBytes: true } }),
  ]);
  const gb = FREE_STORAGE_GB + plans.reduce((s, p) => s + p.benefits.storageGb, 0) + perks.reduce((s, p) => s + (STORAGE_PERK_GB[p.sku] ?? 0), 0);
  return { usedBytes: (offer._sum.sizeBytes ?? 0) + (docs._sum.sizeBytes ?? 0), quotaBytes: gb * 1024 ** 3 };
}

export async function seatLimits(ownerId: string, kind: "family" | "team") {
  const plans = await activePlans(ownerId);
  const has = plans.filter((p) => p.benefits.features.includes(kind));
  if (kind === "family") return { seats: Math.max(0, ...has.map((p) => p.benefits.seats)), units: 0 };
  const [extraSeats, extraUnits] = await Promise.all([activePurchases(ownerId, { sku: "BIZ-08" }), activePurchases(ownerId, { sku: "BIZ-07" })]);
  return {
    seats: Math.max(0, ...has.map((p) => p.benefits.seats)) + extraSeats.length,
    units: Math.max(0, ...plans.map((p) => p.benefits.units)) + extraUnits.length,
  };
}

export type ApiGrant = { purchaseId: string; window: string; calls: number; keys: number };
/** Assinaturas que dão acesso à API: APX-* ou plano com o recurso. */
export async function apiGrants(userId: string, now = new Date()): Promise<ApiGrant[]> {
  const [apx, plans] = await Promise.all([activePurchases(userId, { kind: "API_PLAN", now }), activePlans(userId, now)]);
  return [
    ...apx.map((p) => ({ purchaseId: p.id, window: `${p.id}:${planWindow(p.startsAt!, now).index}`, calls: API_PLAN_CALLS[p.sku] ?? 0, keys: API_PLAN_KEYS[p.sku] ?? 1 })),
    ...plans.filter((p) => p.benefits.features.includes("api")).map((p) => ({ purchaseId: p.purchaseId, window: `${p.purchaseId}:${p.window.index}`, calls: p.benefits.apiCalls, keys: 2 })),
  ];
}

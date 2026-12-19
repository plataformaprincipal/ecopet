import "server-only";
import { createHash, randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { apiGrants } from "./entitlements";
import { OfferError } from "./errors";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** A chave completa só é mostrada na criação; o banco guarda apenas o hash. */
export async function createApiKey(userId: string, name: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`offer-api:${userId}`}))`;
    for (const g of await apiGrants(userId)) {
      if ((await tx.offerApiKey.count({ where: { purchaseId: g.purchaseId, revokedAt: null } })) >= g.keys) continue;
      const key = `eccopet_${randomBytes(24).toString("base64url")}`;
      const row = await tx.offerApiKey.create({ data: { userId, purchaseId: g.purchaseId, name: name.trim().slice(0, 60) || "API", prefix: key.slice(0, 14), hash: sha(key) } });
      return { id: row.id, key, prefix: row.prefix };
    }
    throw new OfferError("KEY_LIMIT", "Seu plano não permite criar mais chaves.", 409);
  });
}

export async function revokeApiKey(userId: string, id: string) {
  await prisma.offerApiKey.updateMany({ where: { id, userId, revokedAt: null }, data: { revokedAt: new Date() } });
}

export async function apiOverview(userId: string) {
  const grants = await apiGrants(userId);
  const [keys, usage] = await Promise.all([
    prisma.offerApiKey.findMany({ where: { userId, revokedAt: null }, orderBy: { createdAt: "desc" }, select: { id: true, name: true, prefix: true, lastUsedAt: true, createdAt: true } }),
    prisma.offerApiUsage.findMany({ where: { window: { in: grants.map((g) => g.window) } } }),
  ]);
  return { keys, quota: grants.reduce((s, g) => s + g.calls, 0), used: usage.reduce((s, u) => s + u.count, 0) };
}

export type ApiAuth = { ok: true; userId: string; remaining: number } | { ok: false; code: string; message: string; status: number };

/** Autentica e debita uma chamada da cota, de forma atômica. */
export async function authenticateApiCall(request: Request): Promise<ApiAuth> {
  const key = /^Bearer (eccopet_[\w-]{20,})$/.exec(request.headers.get("authorization") ?? "")?.[1];
  const row = key ? await prisma.offerApiKey.findUnique({ where: { hash: sha(key) } }) : null;
  if (!row || row.revokedAt) return { ok: false, code: "INVALID_KEY", message: "Chave de API inválida.", status: 401 };
  const grant = (await apiGrants(row.userId)).find((g) => g.purchaseId === row.purchaseId);
  if (!grant) return { ok: false, code: "PLAN_INACTIVE", message: "O plano desta chave não está ativo.", status: 402 };
  await prisma.offerApiUsage.upsert({ where: { window: grant.window }, update: {}, create: { purchaseId: grant.purchaseId, window: grant.window } });
  const hit = await prisma.offerApiUsage.updateMany({ where: { window: grant.window, count: { lt: grant.calls } }, data: { count: { increment: 1 } } });
  if (!hit.count) return { ok: false, code: "QUOTA_EXCEEDED", message: "A cota mensal de chamadas acabou.", status: 429 };
  await prisma.offerApiKey.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } });
  const usage = await prisma.offerApiUsage.findUnique({ where: { window: grant.window } });
  return { ok: true, userId: row.userId, remaining: Math.max(0, grant.calls - (usage?.count ?? 0)) };
}

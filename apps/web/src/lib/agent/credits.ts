import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AI_PLAN_SKU } from "@/lib/ai-commerce/flags";
import { monthKeySaoPaulo, type AgentSettings } from "./policy";

export class AgentCreditError extends Error {
  constructor(public code: "INSUFFICIENT_CREDITS" | "INVALID_AMOUNT", message: string) {
    super(message);
  }
}

function isUniqueViolation(e: unknown) {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

export async function agentCreditBalance(userId: string, tx: Prisma.TransactionClient = prisma): Promise<number> {
  const agg = await tx.agentCreditEntry.aggregate({ where: { userId }, _sum: { delta: true } });
  return agg._sum.delta ?? 0;
}

/** Concessão idempotente (mesma reference nunca credita duas vezes). */
export async function grantAgentCredits(params: {
  userId: string;
  amount: number;
  kind: "GRANT_FREE_MONTHLY" | "GRANT_PLAN_MONTHLY" | "GRANT_PURCHASE" | "GRANT_ADMIN";
  reference: string;
  note?: string;
  actorId?: string;
}): Promise<boolean> {
  if (!Number.isInteger(params.amount) || params.amount <= 0 || params.amount > 1_000_000) {
    throw new AgentCreditError("INVALID_AMOUNT", "Quantidade de créditos inválida.");
  }
  try {
    await prisma.agentCreditEntry.create({
      data: {
        userId: params.userId,
        delta: params.amount,
        kind: params.kind,
        reference: params.reference,
        note: params.note?.slice(0, 300) ?? null,
        actorId: params.actorId ?? null,
      },
    });
    return true;
  } catch (e) {
    if (isUniqueViolation(e)) return false;
    throw e;
  }
}

async function hasActiveAiPlan(userId: string, now: Date) {
  const plan = await prisma.aISubscription.findFirst({
    where: { userId, sku: AI_PLAN_SKU, status: "ACTIVE", currentPeriodStart: { lte: now }, currentPeriodEnd: { gt: now } },
    select: { id: true },
  });
  return Boolean(plan);
}

/** Créditos do mês: grátis para todo usuário + bônus do Plano EccoPet AI (idempotente por mês). */
export async function ensureMonthlyAgentCredits(userId: string, settings: AgentSettings, now = new Date()) {
  const month = monthKeySaoPaulo(now);
  if (settings.freeMonthlyCredits > 0) {
    await grantAgentCredits({
      userId,
      amount: settings.freeMonthlyCredits,
      kind: "GRANT_FREE_MONTHLY",
      reference: `free:${month}:${userId}`,
    });
  }
  if (settings.planMonthlyCredits > 0 && (await hasActiveAiPlan(userId, now))) {
    await grantAgentCredits({
      userId,
      amount: settings.planMonthlyCredits,
      kind: "GRANT_PLAN_MONTHLY",
      reference: `plan:${month}:${userId}`,
    });
  }
}

/**
 * Reserva créditos antes de executar. Serializa por usuário para dois pedidos
 * simultâneos não gastarem o mesmo saldo. Reserva o que houver até `max`,
 * exigindo pelo menos `min`.
 */
export async function reserveAgentCredits(params: { userId: string; runId: string; min: number; max: number }): Promise<number> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`agent-credits:${params.userId}`}))`;
    const balance = await agentCreditBalance(params.userId, tx);
    if (balance < params.min) {
      throw new AgentCreditError("INSUFFICIENT_CREDITS", "Créditos insuficientes para esta tarefa.");
    }
    const amount = Math.min(balance, params.max);
    if (amount > 0) {
      await tx.agentCreditEntry.create({
        data: { userId: params.userId, delta: -amount, kind: "RESERVE", reference: `reserve:${params.runId}`, runId: params.runId },
      });
    }
    return amount;
  });
}

/** Devolve a sobra da reserva (ou tudo, se a tarefa falhou sem fazer nada). Idempotente. */
export async function settleAgentCredits(params: { userId: string; runId: string; reserved: number; charged: number }) {
  const refund = params.reserved - params.charged;
  if (refund <= 0) return;
  try {
    await prisma.agentCreditEntry.create({
      data: { userId: params.userId, delta: refund, kind: "RELEASE", reference: `release:${params.runId}`, runId: params.runId },
    });
  } catch (e) {
    if (!isUniqueViolation(e)) throw e;
  }
}

export async function listAgentCreditEntries(userId: string, take = 30) {
  return prisma.agentCreditEntry.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take });
}

import "server-only";
import { DeliveryMethod, OrderStatus, PaymentMethod, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit-log";
import { assertCheckoutEnabled } from "@/lib/commerce/checkout-flags";
import { createInternalNotification } from "@/lib/notifications/internal";
import { CHECKOUT_DB_TX, withCheckoutCreateRetry } from "@/lib/orders/order-number";
import { commercialOffer } from "@/lib/monetization/commercial-table";
import { checkSkuSellable } from "@/lib/monetization/gate";
import { agentCreditBalance, grantAgentCredits } from "@/lib/agent/credits";
import { OfferError } from "./errors";
import { MER_FACTORS } from "./calc";
import { CYCLE_DAYS, isRecurring, offerSpec, type OfferSpec } from "./specs";
import { planBenefits, planWindow } from "./plans";
import { activePlans, planCovering } from "./entitlements";
import { assertPlacementCapacity } from "./placements";

export const OFFER_ITEM_TYPE = "OFFER";
const DAY = 86_400_000;
const PARTNER_ROLES = new Set(["PARTNER", "CLINIC", "VETERINARIAN", "PETSHOP", "SELLER", "SERVICE_PROVIDER", "ADMIN"]);

type Cycle = "month" | "year" | "once";

export function priceFor(sku: string, cycle: Cycle): number | null {
  const o = commercialOffer(sku);
  if (!o) return null;
  return cycle === "year" ? o.annualCents : o.priceCents;
}

/** Verificações que precisam passar ANTES de cobrar: depois seriam reembolso. */
export async function preflight(params: { userId: string; role: string; spec: OfferSpec; petId?: string | null; db?: Prisma.TransactionClient }) {
  const { spec } = params;
  const db = params.db ?? prisma;
  if (spec.audience === "PARTNER" && !PARTNER_ROLES.has(params.role)) throw new OfferError("PARTNER_ONLY", "Esta oferta é exclusiva para parceiros.", 403);
  if (spec.audience === "ONG" && params.role !== "ONG" && params.role !== "ADMIN") throw new OfferError("ONG_ONLY", "Esta oferta é exclusiva para ONGs.", 403);
  if (spec.needsPet) {
    const pet = params.petId ? await db.pet.findFirst({ where: { id: params.petId, ownerId: params.userId, deletedAt: null } }) : null;
    if (!pet) throw new OfferError("PET_REQUIRED", "Escolha um pet seu para esta oferta.");
    if (spec.sku === "DRE-06" && !(pet.species in MER_FACTORS)) throw new OfferError("SPECIES_UNSUPPORTED", "Este cálculo só vale para cães e gatos.");
    if (spec.sku === "MPT-07" && !pet.isLost) throw new OfferError("PET_NOT_LOST", "Marque o pet como perdido no Meu Pet antes de destacar o aviso.");
  }
  if (spec.kind === "COURSE") {
    const n = await db.learningContent.count({ where: { published: true, ...(spec.sku === "ACD-05" ? {} : { sku: spec.sku }) } });
    if (!n) throw new OfferError("CONTENT_UNAVAILABLE", "O conteúdo desta oferta ainda não foi publicado.", 409);
  }
  if (spec.kind === "PLACEMENT") await assertPlacementCapacity(spec, db);
}

export async function purchaseOffer(params: {
  userId: string; role: string; sku: string; cycle?: "month" | "year"; petId?: string | null; usePlan?: boolean; idempotencyKey?: string | null;
}) {
  const offer = commercialOffer(params.sku);
  const spec = offerSpec(params.sku);
  if (!offer || !spec) throw new OfferError("SKU_UNKNOWN", "Oferta não encontrada.", 404);
  const gate = await checkSkuSellable(offer.id);
  if (!gate.sellable) throw new OfferError("NOT_SELLABLE", "Esta oferta ainda não está liberada para venda.", 409);

  if (params.usePlan) return { ...(await redeemWithPlan({ ...params, spec })), free: true as const };

  assertCheckoutEnabled();
  if (params.idempotencyKey) {
    const existing = await prisma.order.findUnique({ where: { idempotencyKey: params.idempotencyKey } });
    if (existing) {
      if (existing.userId !== params.userId) throw new OfferError("IDEMPOTENCY_CONFLICT", "Conflito de idempotência.", 409);
      return { orderId: existing.id, total: existing.total, free: false as const };
    }
  }
  await preflight({ userId: params.userId, role: params.role, spec, petId: params.petId });

  const cycle: Cycle = offer.cycle === "month" ? (params.cycle === "year" ? "year" : "month") : "once";
  const cents = priceFor(offer.id, cycle);
  if (!cents || cents <= 0) throw new OfferError("PRICE_PENDING", "Oferta sem preço para este período.", 409);
  const total = cents / 100;
  const terms = {
    offerId: offer.id, offer: offer.offer, cycle, priceCents: cents, deliver: offer.deliver, formats: spec.formats,
    durationDays: cycle === "once" ? spec.durationDays : CYCLE_DAYS[cycle], autoRenew: false,
    ...(spec.kind === "PLAN" ? { benefits: planBenefits(offer.id) } : {}),
  };
  const order = await withCheckoutCreateRetry((orderNumber) =>
    prisma.$transaction(
      (tx) =>
        tx.order.create({
          data: {
            orderNumber, userId: params.userId, partnerId: null,
            status: OrderStatus.PENDING, fulfillmentStatus: OrderStatus.PENDING,
            total, grossAmount: total, discount: 0, platformFeeAmount: total, partnerAmount: 0, platformPercentage: 100,
            pricingVersion: "TABELA-PREMIUM",
            pricingSnapshot: { kind: OFFER_ITEM_TYPE, terms } as unknown as Prisma.InputJsonValue,
            currency: "BRL", idempotencyKey: params.idempotencyKey || null,
            shippingAddress: { digital: true }, deliveryMethod: DeliveryMethod.PICKUP_LOCAL, paymentMethod: PaymentMethod.PIX,
            deliveryNotes: OFFER_ITEM_TYPE,
            items: {
              create: [{
                productId: null, itemType: OFFER_ITEM_TYPE, name: offer.offer, quantity: 1, price: total, grossAmount: total,
                platformFeeAmount: total, partnerAmount: 0, pricingVersion: "TABELA-PREMIUM", sku: offer.id,
                petId: spec.needsPet ? params.petId : null,
                metadata: { terms } as unknown as Prisma.InputJsonValue,
              }],
            },
          },
        }),
      CHECKOUT_DB_TX
    )
  );
  await writeAuditLog({ actorId: params.userId, action: "CREATE", module: "offers", resource: "Order", resourceId: order.id, metadata: { sku: offer.id, total, cycle } }).catch(() => undefined);
  return { orderId: order.id, total, free: false as const };
}

/** Estado logo após o pagamento, conforme o tipo. */
function initialState(spec: OfferSpec): { status: string; timed: boolean } {
  // Anúncio conta prazo a partir da aprovação; serviço, a partir da entrega.
  const waits = spec.kind === "PLACEMENT" || spec.kind === "TEAM_SERVICE";
  const immediate = spec.kind === "PERK" || spec.kind === "COURSE" || (isRecurring(spec.sku) && !waits);
  return immediate ? { status: "ACTIVE", timed: true } : { status: "AWAITING_INPUT", timed: false };
}

/** Recursos que somam entre si quando comprados mais de uma vez. */
const ADDITIVE = new Set(["BIZ-07", "BIZ-08", "MPT-08", "MPT-09", "MPT-10"]);

async function redeemWithPlan(params: { userId: string; role: string; spec: OfferSpec; petId?: string | null }) {
  const { spec } = params;
  return prisma.$transaction(async (tx) => {
    // Serializa por usuário: dois cliques não gastam a mesma franquia.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`offer-plan:${params.userId}`}))`;
    const plan = await planCovering(params.userId, spec.sku, tx);
    if (!plan) throw new OfferError("PLAN_QUOTA", "Seu plano não cobre esta oferta ou a franquia do mês acabou.", 409);
    await preflight({ userId: params.userId, role: params.role, spec, petId: params.petId, db: tx });
    const row = await tx.offerPurchase.create({
      data: {
        userId: params.userId, sku: spec.sku, kind: spec.kind, status: initialState(spec).status, source: "PLAN",
        planPurchaseId: plan.purchaseId, petId: spec.needsPet ? params.petId : null, terms: { offerId: spec.sku, plan: plan.benefits.sku },
      },
    });
    return { purchaseId: row.id };
  });
}

/** Pós-pagamento (webhook e polling): cria a compra uma única vez por item. */
export async function grantOffersForPaidOrder(orderId: string): Promise<{ created: number }> {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order) return { created: 0 };
  let created = 0;
  for (const item of order.items) {
    if (item.itemType !== OFFER_ITEM_TYPE || !item.sku) continue;
    const spec = offerSpec(item.sku);
    const offer = commercialOffer(item.sku);
    if (!spec || !offer) continue;
    const terms = ((item.metadata ?? {}) as { terms?: { cycle?: Cycle; priceCents?: number; durationDays?: number | null } }).terms ?? {};
    const cycle = terms.cycle ?? (offer.cycle === "month" ? "month" : "once");
    const init = initialState(spec);
    const now = new Date();
    const days = cycle === "once" ? null : CYCLE_DAYS[cycle];
    const row = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`offer-grant:${order.userId}:${spec.sku}`}))`;
      if (await tx.offerPurchase.findUnique({ where: { orderItemId: item.id }, select: { id: true } })) return null;
      // Renovação antecipada soma ao fim do período atual em vez de perder dias.
      const stackable = init.timed && days && !ADDITIVE.has(spec.sku);
      const current = stackable
        ? await tx.offerPurchase.findFirst({ where: { userId: order.userId, sku: spec.sku, status: "ACTIVE", endsAt: { gt: now } }, orderBy: { endsAt: "desc" } })
        : null;
      const startsAt = init.timed ? (current?.endsAt ?? now) : null;
      return tx.offerPurchase.create({
        data: {
          userId: order.userId, sku: spec.sku, kind: spec.kind, status: init.status, cycle, priceCents: terms.priceCents ?? Math.round(item.price * 100),
          petId: item.petId, orderId: order.id, orderItemId: item.id, terms: terms as Prisma.InputJsonValue,
          startsAt, endsAt: startsAt && days ? new Date(startsAt.getTime() + days * DAY) : null,
        },
      });
    });
    if (!row) continue;
    created++;
    if (row.kind === "PLAN") await grantPlanCredits(order.userId).catch(() => undefined);
    await createInternalNotification({
      userId: order.userId, type: "PAYMENT", title: `${offer.offer}: pagamento confirmado`,
      body: row.status === "AWAITING_INPUT" ? "Falta você informar os dados para começarmos." : "Seu acesso está liberado.",
      actionUrl: `/minhas-ofertas/${row.id}`, data: { purchaseId: row.id, sku: row.sku, idempotencyKey: `offer-grant:${row.id}` },
    }).catch(() => undefined);
  }
  return { created };
}

/** Créditos mensais do agente inclusos nos planos. Idempotente por janela. */
export async function grantPlanCredits(userId: string, now = new Date()) {
  for (const plan of await activePlans(userId, now)) {
    if (plan.benefits.agentCredits <= 0) continue;
    await grantAgentCredits({
      userId, amount: plan.benefits.agentCredits, kind: "GRANT_PLAN_MONTHLY",
      reference: `offer-plan:${plan.purchaseId}:${planWindow(plan.startsAt, now).index}`, note: `Plano ${plan.benefits.sku}`,
    });
  }
}

/** Estorno ou contestação: encerra acesso, veiculação, chaves e créditos ainda não usados. */
export async function revokeOffersForOrder(orderId: string, reason: string) {
  const rows = await prisma.offerPurchase.findMany({ where: { orderId, status: { not: "REFUNDED" } } });
  for (const row of rows) {
    await prisma.$transaction(async (tx) => {
      const now = new Date();
      await tx.offerPurchase.update({ where: { id: row.id }, data: { status: "REFUNDED", cancelledAt: now, adminNote: reason } });
      await tx.offerPlacement.updateMany({ where: { purchaseId: row.id, status: { in: ["PENDING_REVIEW", "APPROVED"] } }, data: { status: "ENDED", endsAt: now } });
      await tx.offerApiKey.updateMany({ where: { purchaseId: row.id, revokedAt: null }, data: { revokedAt: now } });
      // O que foi resgatado pela franquia e ainda não foi entregue cai junto.
      await tx.offerPurchase.updateMany({ where: { planPurchaseId: row.id, status: { in: ["AWAITING_INPUT", "FAILED"] } }, data: { status: "CANCELLED", cancelledAt: now } });
      if (row.kind !== "PLAN") return;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`agent-credits:${row.userId}`}))`;
      const granted = await tx.agentCreditEntry.aggregate({ where: { userId: row.userId, reference: { startsWith: `offer-plan:${row.id}:` } }, _sum: { delta: true } });
      const reference = `revoke-offer:${row.id}`;
      if (!granted._sum.delta || (await tx.agentCreditEntry.findUnique({ where: { reference } }))) return;
      const take = Math.min(granted._sum.delta, Math.max(0, await agentCreditBalance(row.userId, tx)));
      await tx.agentCreditEntry.create({ data: { userId: row.userId, delta: -take, kind: "REVOKE_REFUND", reference, note: reason } });
    });
  }
}

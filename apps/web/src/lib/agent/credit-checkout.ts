import "server-only";
import { DeliveryMethod, OrderStatus, PaymentMethod, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { assertCheckoutEnabled } from "@/lib/commerce/checkout-flags";
import { CHECKOUT_DB_TX, withCheckoutCreateRetry } from "@/lib/orders/order-number";
import { writeAuditLog } from "@/lib/audit-log";
import { commercialOffer } from "@/lib/monetization/commercial-table";
import { checkSkuSellable } from "@/lib/monetization/gate";
import { agentCreditBalance, grantAgentCredits } from "./credits";
import { creditsForOffer } from "./credit-packs";

export { creditsForOffer };

/** Tipo de item dos pacotes de créditos (já é digital/autoatendido em eccopet-access). */
export const AGENT_CREDIT_ITEM_TYPE = "AI_CREDIT";

export class AgentCheckoutError extends Error {
  constructor(public code: string, message: string, public status = 400) {
    super(message);
  }
}

/**
 * Cria o pedido de um pacote de créditos. Só passa se a oferta estiver ACTIVE
 * no gate único. O pagamento segue pelo checkout Mercado Pago já existente;
 * os créditos entram no webhook/polling de aprovação (fulfillApprovedOrder).
 */
export async function createAgentCreditOrder(params: { userId: string; sku: string; idempotencyKey?: string | null }) {
  const offer = commercialOffer(params.sku);
  const credits = creditsForOffer(params.sku);
  if (!offer || !credits) throw new AgentCheckoutError("SKU_UNKNOWN", "Pacote de créditos não encontrado.", 404);

  const gate = await checkSkuSellable(offer.id);
  if (!gate.sellable) throw new AgentCheckoutError("NOT_SELLABLE", "Esta oferta ainda não está liberada para venda.", 409);
  assertCheckoutEnabled();

  const cents = offer.priceCents ?? 0;
  if (!(cents > 0)) throw new AgentCheckoutError("PRICE_PENDING", "Pacote sem preço definido.", 409);

  if (params.idempotencyKey) {
    const existing = await prisma.order.findUnique({ where: { idempotencyKey: params.idempotencyKey } });
    if (existing) {
      if (existing.userId !== params.userId) throw new AgentCheckoutError("IDEMPOTENCY_CONFLICT", "Conflito de idempotência.", 409);
      return { orderId: existing.id, total: existing.total, credits };
    }
  }

  const total = cents / 100;
  const terms = {
    offerId: offer.id,
    offer: offer.offer,
    priceLabel: offer.priceLabel,
    credits,
    deliver: offer.deliver,
    refund: "Créditos não usados podem ser reembolsados; créditos já consumidos não.",
  };

  const order = await withCheckoutCreateRetry((orderNumber) =>
    prisma.$transaction(
      (tx) =>
        tx.order.create({
          data: {
            orderNumber,
            userId: params.userId,
            partnerId: null,
            status: OrderStatus.PENDING,
            fulfillmentStatus: OrderStatus.PENDING,
            total,
            grossAmount: total,
            discount: 0,
            platformFeeAmount: total,
            partnerAmount: 0,
            platformPercentage: 100,
            pricingVersion: "TABELA-PREMIUM",
            pricingSnapshot: { kind: AGENT_CREDIT_ITEM_TYPE, terms } as Prisma.InputJsonValue,
            currency: "BRL",
            idempotencyKey: params.idempotencyKey || null,
            shippingAddress: { digital: true },
            deliveryMethod: DeliveryMethod.PICKUP_LOCAL,
            paymentMethod: PaymentMethod.PIX,
            deliveryNotes: AGENT_CREDIT_ITEM_TYPE,
            items: {
              create: [
                {
                  productId: null,
                  itemType: AGENT_CREDIT_ITEM_TYPE,
                  name: `EccoPet Credits — ${offer.offer}`,
                  quantity: 1,
                  price: total,
                  grossAmount: total,
                  platformFeeAmount: total,
                  partnerAmount: 0,
                  pricingVersion: "TABELA-PREMIUM",
                  sku: offer.id,
                  metadata: { agentCredits: credits, terms } as Prisma.InputJsonValue,
                },
              ],
            },
          },
        }),
      CHECKOUT_DB_TX
    )
  );

  await writeAuditLog({
    actorId: params.userId,
    action: "CREATE",
    module: "agent",
    resource: "Order",
    resourceId: order.id,
    metadata: { sku: offer.id, credits, total },
  }).catch(() => undefined);

  return { orderId: order.id, total, credits };
}

/** Fulfillment pós-pagamento: credita o pacote uma única vez por item. */
export async function grantAgentCreditsForPaidOrder(orderId: string): Promise<{ created: number }> {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order) return { created: 0 };
  let created = 0;
  for (const item of order.items) {
    if (item.itemType !== AGENT_CREDIT_ITEM_TYPE || !item.sku) continue;
    const credits = creditsForOffer(item.sku);
    if (!credits) continue;
    const ok = await grantAgentCredits({
      userId: order.userId,
      amount: credits * Math.max(1, item.quantity),
      kind: "GRANT_PURCHASE",
      reference: `order-item:${item.id}`,
      note: `Pedido #${order.orderNumber} (${item.sku})`,
    });
    if (ok) created++;
  }
  return { created };
}

/**
 * Estorno/chargeback: tira do saldo os créditos do pacote que ainda não foram
 * usados (o saldo nunca fica negativo). Idempotente.
 */
export async function revokeAgentCreditsForOrder(orderId: string, reason: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order) return;
  for (const item of order.items) {
    if (item.itemType !== AGENT_CREDIT_ITEM_TYPE) continue;
    const granted = await prisma.agentCreditEntry.findUnique({ where: { reference: `order-item:${item.id}` } });
    if (!granted) continue;
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`agent-credits:${order.userId}`}))`;
      const exists = await tx.agentCreditEntry.findUnique({ where: { reference: `revoke:${item.id}` } });
      if (exists) return;
      const balance = await agentCreditBalance(order.userId, tx);
      const take = Math.min(granted.delta, Math.max(0, balance));
      await tx.agentCreditEntry.create({
        data: {
          userId: order.userId,
          delta: -take,
          kind: "REVOKE_REFUND",
          reference: `revoke:${item.id}`,
          note: `${reason} pedido #${order.orderNumber}`,
        },
      });
    });
  }
}

/**
 * Teste de homologação (Test Lab) do razão de créditos: concede, reserva,
 * cobra parte, devolve a sobra e confere o saldo — tudo numa transação que é
 * desfeita no fim, sem deixar resíduo.
 */
export async function selfTestAgentCreditLedger(userId: string, sku: string) {
  const credits = creditsForOffer(sku) ?? 10;
  const ROLLBACK = "AGENT_LEDGER_SELFTEST_ROLLBACK";
  const steps: string[] = [];
  try {
    await prisma.$transaction(async (tx) => {
      const before = await agentCreditBalance(userId, tx);
      const tag = `selftest:${Date.now()}`;
      await tx.agentCreditEntry.create({ data: { userId, delta: credits, kind: "GRANT_PURCHASE", reference: `${tag}:grant` } });
      if ((await agentCreditBalance(userId, tx)) !== before + credits) throw new Error("recarga não somou o pacote");
      steps.push(`recarga +${credits}`);
      const reserve = Math.min(5, credits);
      await tx.agentCreditEntry.create({ data: { userId, delta: -reserve, kind: "RESERVE", reference: `${tag}:reserve` } });
      steps.push(`reserva -${reserve}`);
      const charged = Math.min(2, reserve);
      await tx.agentCreditEntry.create({ data: { userId, delta: reserve - charged, kind: "RELEASE", reference: `${tag}:release` } });
      steps.push(`débito ${charged} e devolução +${reserve - charged}`);
      const after = await agentCreditBalance(userId, tx);
      if (after !== before + credits - charged) throw new Error(`saldo esperado ${before + credits - charged}, obtido ${after}`);
      steps.push(`saldo conferido (${after - before >= 0 ? "+" : ""}${after - before})`);
      throw new Error(ROLLBACK);
    });
  } catch (e) {
    if (!(e instanceof Error) || e.message !== ROLLBACK) {
      return { ok: false, detail: e instanceof Error ? e.message : "erro" };
    }
  }
  return { ok: true, detail: `${steps.join(" → ")}; transação desfeita` };
}

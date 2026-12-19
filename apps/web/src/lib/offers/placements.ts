import "server-only";
import type { OfferPlacement, OfferPurchase, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createInternalNotification } from "@/lib/notifications/internal";
import { OfferError } from "./errors";
import { offerSpec, type OfferSpec, type Slot } from "./specs";

const DAY = 86_400_000;
/** Espaços vendidos ao mesmo tempo por área. Acima disso a venda fecha até liberar vaga. */
export const SLOT_CAPACITY: Record<Slot, number> = { HOME: 6, MARKETPLACE: 30, FEED: 30, CAMPAIGNS: 10 };

/** Vagas ocupadas: veiculações abertas e compras pagas que ainda não viraram anúncio. */
export async function slotUsage(slot: Slot, db: Prisma.TransactionClient = prisma) {
  const now = new Date();
  const [open, waiting] = await Promise.all([
    db.offerPlacement.count({ where: { slot, OR: [{ status: "PENDING_REVIEW" }, { status: "APPROVED", endsAt: { gt: now } }] } }),
    db.offerPurchase.findMany({ where: { kind: "PLACEMENT", status: "AWAITING_INPUT" }, select: { sku: true } }),
  ]);
  return open + waiting.filter((w) => offerSpec(w.sku)?.slots.includes(slot)).length;
}

export async function assertPlacementCapacity(spec: OfferSpec, db: Prisma.TransactionClient = prisma) {
  for (const slot of spec.slots) {
    if ((await slotUsage(slot, db)) >= SLOT_CAPACITY[slot]) throw new OfferError("NO_INVENTORY", "Não há espaço publicitário disponível agora. Tente novamente em alguns dias.", 409);
  }
}

/** Cria as veiculações em análise a partir do formulário da compra. */
export async function createPlacements(purchase: OfferPurchase, input: Record<string, string | number>, imageFileId: string | null) {
  const spec = offerSpec(purchase.sku)!;
  let title = String(input.title ?? "");
  let body = input.body ? String(input.body) : null;
  let linkUrl = String(input.linkUrl ?? "");
  let targetType = "LINK";
  let imageUrl: string | null = imageFileId ? `/api/offers/media/${imageFileId}` : null;
  if (spec.needsPet && purchase.petId) {
    const pet = await prisma.pet.findUniqueOrThrow({ where: { id: purchase.petId } });
    targetType = "PET";
    imageUrl = pet.photo?.startsWith("https://") ? pet.photo : null;
    if (purchase.sku === "MPT-07") {
      if (!pet.isLost) throw new OfferError("PET_NOT_LOST", "Este pet não está marcado como perdido.");
      title = `Procura-se: ${pet.name}`;
      body = [body, pet.lostCity && `Região: ${pet.lostCity}`, `Contato: ${input.contact}`].filter(Boolean).join(" · ");
      linkUrl = pet.publicProfile && pet.qrCodeSlug ? `/pet/${pet.qrCodeSlug}` : "/social";
    } else linkUrl = `/feed/profile/${purchase.userId}`;
  }
  await prisma.$transaction([
    ...spec.slots.map((slot) =>
      prisma.offerPlacement.create({
        data: {
          purchaseId: purchase.id, userId: purchase.userId, sku: purchase.sku, slot, targetType, targetId: purchase.petId, title: title.slice(0, 90),
          body: body?.slice(0, 280) ?? null, imageUrl, linkUrl, category: input.category ? String(input.category) : null, region: input.state ? String(input.state) : null,
        },
      })
    ),
    prisma.offerPurchase.update({ where: { id: purchase.id }, data: { status: "AWAITING_REVIEW", input } }),
  ]);
}

/** Aprovação do Admin: o prazo contratado só começa a contar aqui. */
export async function reviewPlacements(params: { purchaseId: string; approve: boolean; note: string | null; actorId: string }) {
  const purchase = await prisma.offerPurchase.findUnique({ where: { id: params.purchaseId } });
  const spec = purchase && offerSpec(purchase.sku);
  if (!purchase || !spec || purchase.status !== "AWAITING_REVIEW") throw new OfferError("NOT_IN_REVIEW", "Esta veiculação não está em análise.", 409);
  if (!params.approve && !params.note) throw new OfferError("REASON_REQUIRED", "Informe o motivo da recusa.");
  const now = new Date();
  const days = purchase.cycle === "year" ? 365 : (spec.durationDays ?? 7);
  const endsAt = new Date(now.getTime() + days * DAY);
  await prisma.$transaction([
    prisma.offerPlacement.updateMany({
      where: { purchaseId: purchase.id, status: "PENDING_REVIEW" },
      data: { status: params.approve ? "APPROVED" : "REJECTED", reviewNote: params.note, reviewedById: params.actorId, ...(params.approve ? { startsAt: now, endsAt } : {}) },
    }),
    prisma.offerPurchase.update({
      where: { id: purchase.id },
      // Recusado volta para o cliente corrigir; nada é consumido.
      data: params.approve ? { status: "ACTIVE", startsAt: now, endsAt, error: null } : { status: "AWAITING_INPUT", error: params.note },
    }),
  ]);
  await createInternalNotification({
    userId: purchase.userId, type: "PAYMENT",
    title: params.approve ? "Seu anúncio está no ar" : "Seu anúncio precisa de ajustes",
    body: params.approve ? `Veiculação até ${endsAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}.` : (params.note ?? ""),
    actionUrl: `/minhas-ofertas/${purchase.id}`,
  }).catch(() => undefined);
}

export async function servePlacements(params: { slot: Slot; category?: string | null; region?: string | null; take?: number }) {
  const now = new Date();
  const rows = await prisma.offerPlacement.findMany({
    where: {
      slot: params.slot, status: "APPROVED", startsAt: { lte: now }, endsAt: { gt: now },
      AND: [
        { OR: [{ category: null }, ...(params.category ? [{ category: params.category }] : [])] },
        { OR: [{ region: null }, ...(params.region ? [{ region: params.region }] : [])] },
      ],
    },
    // Menos exibidos primeiro: todos os anunciantes aparecem.
    orderBy: { impressions: "asc" },
    take: Math.min(params.take ?? 3, 6),
  });
  // Pet encontrado sai do destaque na hora.
  const lost = rows.filter((r) => r.sku === "MPT-07" && r.targetId);
  const still = lost.length ? new Set((await prisma.pet.findMany({ where: { id: { in: lost.map((r) => r.targetId!) }, isLost: true }, select: { id: true } })).map((p) => p.id)) : new Set<string>();
  return rows.filter((r) => r.sku !== "MPT-07" || still.has(r.targetId!)).map(publicPlacement);
}

export function publicPlacement(p: OfferPlacement) {
  return { id: p.id, title: p.title, body: p.body, imageUrl: p.imageUrl, linkUrl: p.linkUrl, lostPet: p.sku === "MPT-07" };
}

export async function recordPlacementEvent(id: string, event: "impression" | "click") {
  const now = new Date();
  await prisma.offerPlacement.updateMany({
    where: { id, status: "APPROVED", endsAt: { gt: now } },
    data: event === "click" ? { clicks: { increment: 1 } } : { impressions: { increment: 1 } },
  });
}

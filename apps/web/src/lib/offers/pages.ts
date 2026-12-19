import "server-only";
import type { OfferPurchase } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type Row = Pick<OfferPurchase, "sku" | "kind" | "status" | "input" | "startsAt" | "endsAt">;

/** Página acessível por link: publicada, vigente e não marcada como privada. */
export function isPublicPage(p: Row, now = new Date()): boolean {
  const input = p.input as { privacy?: string } | null;
  if (p.status !== "ACTIVE" || !input || (p.endsAt && p.endsAt <= now)) return false;
  if (p.sku === "MPT-02") return true;
  return p.kind === "PAGE" && input.privacy !== "private";
}

export async function loadPage(id: string, viewerId: string | null) {
  const p = await prisma.offerPurchase.findUnique({ where: { id }, include: { files: { where: { role: "INPUT" }, orderBy: { createdAt: "asc" }, select: { id: true, name: true } } } });
  if (!p || !(isPublicPage(p) || (p.userId === viewerId && p.kind === "PAGE" && p.status === "ACTIVE"))) return null;
  const pet = p.sku === "MPT-02" && p.petId ? await prisma.pet.findFirst({ where: { id: p.petId, deletedAt: null }, select: { name: true, photo: true, isLost: true } }) : null;
  if (p.sku === "MPT-02" && !pet) return null;
  return { sku: p.sku, ownerId: p.userId, input: (p.input ?? {}) as Record<string, string>, files: p.files, pet };
}

/** Tema do perfil (SOC-01), só enquanto a assinatura estiver ativa. */
export async function profileTheme(userId: string) {
  const p = await prisma.offerPurchase.findFirst({ where: { userId, sku: "SOC-01", status: "ACTIVE", endsAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } });
  const input = p?.input as { headline?: string; accent?: string; linkUrl?: string } | null;
  return input?.headline ? { headline: input.headline, accent: input.accent ?? "green", linkUrl: input.linkUrl ?? null } : null;
}

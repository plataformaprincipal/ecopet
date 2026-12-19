import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { activePurchases } from "@/lib/offers/entitlements";
import { OfferError } from "@/lib/offers/errors";
import { asUser } from "@/lib/offers/http";

export const dynamic = "force-dynamic";

/** A assinatura educacional (ACD-05) abre a biblioteca toda; as demais abrem o próprio conteúdo. */
async function allowedWhere(userId: string) {
  const skus = (await activePurchases(userId, { kind: "COURSE" })).map((p) => p.sku);
  return skus.includes("ACD-05") ? { published: true } : { published: true, sku: { in: skus } };
}

export const GET = (r: Request) => asUser(r, null, async (u) => ({
  contents: await prisma.learningContent.findMany({ where: await allowedWhere(u.id), orderBy: { createdAt: "asc" }, include: { progress: { where: { userId: u.id }, select: { completed: true, completedAt: true } } } }),
}));

export const POST = (r: Request) => asUser(r, z.object({ contentId: z.string().max(60), completed: z.array(z.number().int().min(0)).max(500) }), async (u, b) => {
  const content = await prisma.learningContent.findFirst({ where: { id: b.contentId, ...(await allowedWhere(u.id)) } });
  if (!content) throw new OfferError("FORBIDDEN", "Conteúdo não liberado.", 403);
  const total = (content.lessons as unknown[]).length;
  const completed = [...new Set(b.completed)].filter((i) => i < total).sort((x, y) => x - y);
  const completedAt = total > 0 && completed.length === total ? new Date() : null;
  await prisma.learningProgress.upsert({ where: { userId_contentId: { userId: u.id, contentId: content.id } }, update: { completed, completedAt }, create: { userId: u.id, contentId: content.id, completed, completedAt } });
  return { completed, done: Boolean(completedAt) };
});

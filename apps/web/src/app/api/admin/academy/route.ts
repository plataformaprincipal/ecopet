import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit-log";
import { OfferError } from "@/lib/offers/errors";
import { asAdmin } from "@/lib/offers/http";
import { safeHttps } from "@/lib/offers/specs";

export const dynamic = "force-dynamic";
const Lesson = z.object({ title: z.string().trim().min(2).max(200), body: z.string().trim().max(60_000), videoUrl: z.string().max(500).optional(), question: z.string().max(1000).optional(), answer: z.string().max(2000).optional() });
const Body = z.object({ id: z.string().max(60).optional(), sku: z.string().regex(/^ACD-0[1-7]$/), title: z.string().trim().min(3).max(200), summary: z.string().trim().min(10).max(1000), lessons: z.array(Lesson).min(1).max(200), published: z.boolean() });

export const GET = (r: Request) => asAdmin(r, null, async () => ({ contents: await prisma.learningContent.findMany({ orderBy: { updatedAt: "desc" } }) }));
export const POST = (r: Request) => asAdmin(r, Body, async (u, { id, ...b }) => {
  const lessons = b.lessons.map((l) => ({ ...l, videoUrl: l.videoUrl ? safeHttps(l.videoUrl) : undefined }));
  if (lessons.some((l) => l.videoUrl === null)) throw new OfferError("INVALID_URL", "O link do vídeo precisa começar com https://.");
  // Aula vazia não é conteúdo: quem paga precisa encontrar texto ou vídeo em todas.
  if (b.published && lessons.some((l) => l.body.length < 200 && !l.videoUrl)) throw new OfferError("LESSON_EMPTY", "Cada aula publicada precisa de vídeo ou de texto com ao menos 200 caracteres.");
  const data = { ...b, lessons: lessons as unknown as object[] };
  const row = id ? await prisma.learningContent.update({ where: { id }, data }) : await prisma.learningContent.create({ data: { ...data, createdById: u.id } });
  await writeAuditLog({ actorId: u.id, action: id ? "UPDATE" : "CREATE", module: "academy", resource: "LearningContent", resourceId: row.id, metadata: { sku: row.sku, published: row.published } }).catch(() => undefined);
  return { content: row };
});

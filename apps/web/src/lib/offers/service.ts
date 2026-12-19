import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit-log";
import { createInternalNotification } from "@/lib/notifications/internal";
import { notifyOwner } from "@/lib/alerts/owner-alerts";
import { createPost } from "@/lib/social/posts";
import { commercialOffer } from "@/lib/monetization/commercial-table";
import { emptyDoc } from "./doc";
import { activePurchases, storageStatus } from "./entitlements";
import { OfferError } from "./errors";
import { grantPlanCredits } from "./purchase";
import { createPlacements } from "./placements";
import { isRecurring, offerSpec, parseOfferInput } from "./specs";

const DAY = 86_400_000;
/** A Vercel corta o corpo da requisição em 4,5 MB. */
export const MAX_FILE_BYTES = 4 * 1024 * 1024;
const MAGIC: Record<string, (b: Buffer) => boolean> = {
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8,
  "image/png": (b) => b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])),
  "application/pdf": (b) => b.toString("ascii", 0, 5) === "%PDF-",
};
/** Formulário pode ser (re)enviado nestes estados. */
const EDITABLE = new Set(["AWAITING_INPUT", "FAILED"]);

export async function ownedPurchase(userId: string, id: string) {
  const p = await prisma.offerPurchase.findFirst({ where: { id, userId } });
  if (!p) throw new OfferError("NOT_FOUND", "Compra não encontrada.", 404);
  return p;
}
const liveFor = (p: { status: string; startsAt: Date | null; endsAt: Date | null }, now = new Date()) => p.status === "ACTIVE" && (!p.startsAt || p.startsAt <= now) && (!p.endsAt || p.endsAt > now);

function assertEditable(p: Awaited<ReturnType<typeof ownedPurchase>>) {
  if (!EDITABLE.has(p.status) && !liveFor(p)) throw new OfferError("NOT_EDITABLE", "Esta compra não aceita alterações agora.", 409);
  if (p.kind === "PLACEMENT" && p.status === "ACTIVE") throw new OfferError("NOT_EDITABLE", "O anúncio já está no ar.", 409);
}

export async function addFile(userId: string, purchaseId: string, file: { name: string; mimeType: string; data: Buffer }) {
  const p = await ownedPurchase(userId, purchaseId);
  assertEditable(p);
  const spec = offerSpec(p.sku)!;
  if (!MAGIC[file.mimeType]?.(file.data)) throw new OfferError("FILE_TYPE", "Envie JPG, PNG ou PDF.");
  const imageOnly = spec.kind === "PAGE" || spec.kind === "PLACEMENT" || spec.kind === "IMAGES" || p.sku === "STU-04";
  if (imageOnly && file.mimeType === "application/pdf") throw new OfferError("FILE_TYPE", "Envie JPG ou PNG.");
  if (file.data.length > MAX_FILE_BYTES) throw new OfferError("FILE_TOO_LARGE", "O arquivo passa de 4 MB.");
  const storage = await storageStatus(userId);
  if (storage.usedBytes + file.data.length > storage.quotaBytes) throw new OfferError("STORAGE_FULL", "Seu espaço acabou. Apague arquivos ou amplie o armazenamento.", 409);
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`offer-file:${p.id}`}))`;
    if ((await tx.offerFile.count({ where: { purchaseId: p.id, role: "INPUT" } })) >= spec.maxFiles) throw new OfferError("FILE_LIMIT", `Esta oferta aceita até ${spec.maxFiles} arquivo(s).`);
    return tx.offerFile.create({ data: { purchaseId: p.id, userId, role: "INPUT", name: file.name.replace(/[^\p{L}\p{N}._ -]/gu, "_").slice(0, 120), mimeType: file.mimeType, sizeBytes: file.data.length, data: new Uint8Array(file.data) }, select: { id: true, name: true, mimeType: true, sizeBytes: true } });
  });
}

export async function removeFile(userId: string, purchaseId: string, fileId: string) {
  const p = await ownedPurchase(userId, purchaseId);
  assertEditable(p);
  await prisma.offerFile.deleteMany({ where: { id: fileId, purchaseId: p.id, role: "INPUT" } });
}

/** Recebe o formulário e encaminha ao executor. `run: true` = há trabalho assíncrono a fazer. */
export async function submitInput(userId: string, purchaseId: string, raw: unknown): Promise<{ run: boolean }> {
  const p = await ownedPurchase(userId, purchaseId);
  assertEditable(p);
  const spec = offerSpec(p.sku)!;
  const { value, errors } = parseOfferInput(spec, raw);
  if (errors.length) throw new OfferError(errors[0]!.code === "REQUIRED" ? "FIELD_REQUIRED" : "FIELD_INVALID", `Confira os campos: ${errors.map((e) => e.field).join(", ")}`);
  const files = await prisma.offerFile.findMany({ where: { purchaseId: p.id, role: "INPUT" }, select: { id: true }, orderBy: { createdAt: "asc" } });
  if (files.length < spec.minFiles) throw new OfferError("FILES_REQUIRED", `Envie ao menos ${spec.minFiles} arquivo(s).`);
  const input = value as Prisma.InputJsonValue;
  const now = new Date();

  switch (spec.kind) {
    case "PLACEMENT":
      await createPlacements(p, value, files[0]?.id ?? null);
      await notifyOwner({ severity: "P2", title: "Anúncio aguardando aprovação", message: `${p.sku}: ${value.title ?? ""}`, dedupeKey: `offer-review:${p.id}`, actionPath: "/admin/ofertas" }).catch(() => undefined);
      return { run: false };
    case "TEAM_SERVICE":
      await prisma.offerPurchase.update({ where: { id: p.id }, data: { input, status: "AWAITING_TEAM" } });
      await notifyOwner({ severity: "P2", title: "Serviço vendido aguardando atendimento", message: `${p.sku} ${commercialOffer(p.sku)?.offer}`, dedupeKey: `offer-team:${p.id}`, actionPath: "/admin/ofertas" }).catch(() => undefined);
      return { run: false };
    case "PAGE":
      await prisma.offerPurchase.update({ where: { id: p.id }, data: { input, status: "ACTIVE", startsAt: p.startsAt ?? now, deliveredAt: now, output: emptyDoc(String(value.title), String(value.body ?? "EccoPet")) as unknown as Prisma.InputJsonValue } });
      return { run: false };
    case "PERK":
      await prisma.offerPurchase.update({ where: { id: p.id }, data: { input, deliveredAt: p.deliveredAt ?? now } });
      return { run: false };
    default: {
      // Troca de estado condicional: dois envios simultâneos não executam duas vezes.
      const r = await prisma.offerPurchase.updateMany({ where: { id: p.id, status: p.status }, data: { input, status: "QUEUED" } });
      return { run: r.count === 1 };
    }
  }
}

/** Equipe: entrega, agenda ou devolve um serviço. */
export async function handleByTeam(params: { purchaseId: string; action: "note" | "deliver"; note: string; actorId: string }) {
  const p = await prisma.offerPurchase.findUnique({ where: { id: params.purchaseId } });
  if (!p || p.status !== "AWAITING_TEAM") throw new OfferError("NOT_WAITING", "Esta compra não está na fila da equipe.", 409);
  const now = new Date();
  const monthly = isRecurring(p.sku);
  const files = await prisma.offerFile.count({ where: { purchaseId: p.id, role: "OUTPUT" } });
  if (params.action === "deliver" && !files && params.note.trim().length < 20) throw new OfferError("EVIDENCE_REQUIRED", "Anexe um arquivo ou descreva o que foi entregue (mínimo 20 caracteres).");
  await prisma.offerPurchase.update({
    where: { id: p.id },
    data: {
      handledById: params.actorId, adminNote: params.note, error: null,
      ...(params.action === "deliver"
        ? { deliveredAt: now, ...(monthly ? { status: "ACTIVE", startsAt: now, endsAt: new Date(now.getTime() + (p.cycle === "year" ? 365 : 30) * DAY) } : { status: "DELIVERED" }) }
        : {}),
    },
  });
  await writeAuditLog({ actorId: params.actorId, action: "UPDATE", module: "offers", resource: "OfferPurchase", resourceId: p.id, metadata: { action: params.action, note: params.note } }).catch(() => undefined);
  await createInternalNotification({ userId: p.userId, type: "PAYMENT", title: params.action === "deliver" ? `${commercialOffer(p.sku)?.offer}: entregue` : `${commercialOffer(p.sku)?.offer}: mensagem da equipe`, body: params.note.slice(0, 200), actionUrl: `/minhas-ofertas/${p.id}` }).catch(() => undefined);
}

// ── Publicações agendadas (SOC-06) ───────────────────────────────────────────
export const MAX_SCHEDULED = 60;
export async function schedulePost(userId: string, content: string, scheduledAt: Date) {
  if (!(await activePurchases(userId, { sku: "SOC-06" })).length) throw new OfferError("PLAN_REQUIRED", "Assine as Ferramentas de criadores para agendar.", 402);
  const t = scheduledAt.getTime();
  if (!Number.isFinite(t) || t < Date.now() + 60_000 || t > Date.now() + 90 * DAY) throw new OfferError("INVALID_DATE", "Escolha uma data futura, em até 90 dias.");
  if (!content.trim() || content.length > 2000) throw new OfferError("INVALID_CONTENT", "Escreva o texto da publicação (até 2.000 caracteres).");
  if ((await prisma.scheduledSocialPost.count({ where: { userId, status: "PENDING" } })) >= MAX_SCHEDULED) throw new OfferError("LIMIT", `Limite de ${MAX_SCHEDULED} publicações agendadas.`, 409);
  return prisma.scheduledSocialPost.create({ data: { userId, content: content.trim(), scheduledAt } });
}

export async function publishDuePosts(now = new Date()) {
  const due = await prisma.scheduledSocialPost.findMany({ where: { status: "PENDING", scheduledAt: { lte: now } }, take: 50, orderBy: { scheduledAt: "asc" } });
  let published = 0;
  for (const s of due) {
    // Reserva antes de publicar: execuções simultâneas do cron não duplicam.
    if (!(await prisma.scheduledSocialPost.updateMany({ where: { id: s.id, status: "PENDING" }, data: { status: "PUBLISHED" } })).count) continue;
    try {
      if (!(await activePurchases(s.userId, { sku: "SOC-06", now })).length) throw new Error("Assinatura encerrada antes da data.");
      const post = await createPost({ authorId: s.userId, content: s.content });
      await prisma.scheduledSocialPost.update({ where: { id: s.id }, data: { postId: post.id } });
      published++;
    } catch (e) {
      await prisma.scheduledSocialPost.update({ where: { id: s.id }, data: { status: "FAILED", error: e instanceof Error ? e.message.slice(0, 200) : "erro" } });
    }
  }
  return { published, failed: due.length - published };
}

/** Rotina periódica: vencimentos, avisos, créditos do mês, agendamentos e follow-ups. */
export async function runOfferMaintenance(now = new Date()) {
  const expired = await prisma.offerPurchase.updateMany({ where: { status: "ACTIVE", endsAt: { lte: now } }, data: { status: "EXPIRED" } });
  await prisma.offerPlacement.updateMany({ where: { status: "APPROVED", endsAt: { lte: now } }, data: { status: "ENDED" } });

  const soon = await prisma.offerPurchase.findMany({ where: { status: "ACTIVE", cycle: { in: ["month", "year"] }, renewalNotifiedAt: null, endsAt: { gt: now, lte: new Date(now.getTime() + 5 * DAY) } }, take: 200 });
  for (const p of soon) {
    await prisma.offerPurchase.update({ where: { id: p.id }, data: { renewalNotifiedAt: now } });
    const renewed = await prisma.offerPurchase.count({ where: { userId: p.userId, sku: p.sku, status: "ACTIVE", startsAt: { gte: p.endsAt! } } });
    if (renewed) continue;
    await createInternalNotification({ userId: p.userId, type: "PAYMENT", title: `${commercialOffer(p.sku)?.offer} vence em breve`, body: "Não há cobrança automática. Renove para não perder o acesso.", actionUrl: `/minhas-ofertas/${p.id}` }).catch(() => undefined);
  }

  const plans = await prisma.offerPurchase.findMany({ where: { kind: "PLAN", status: "ACTIVE" }, select: { userId: true }, distinct: ["userId"] });
  for (const { userId } of plans) await grantPlanCredits(userId, now).catch(() => undefined);

  const leads = await prisma.partnerLead.findMany({ where: { notifiedAt: null, followUpAt: { lte: now }, stage: { notIn: ["WON", "LOST"] } }, take: 200 });
  for (const l of leads) {
    await prisma.partnerLead.update({ where: { id: l.id }, data: { notifiedAt: now } });
    await createInternalNotification({ userId: l.ownerId, type: "SYSTEM", title: "Hora de retomar um contato", body: l.name, actionUrl: "/partner/pro" }).catch(() => undefined);
  }
  const posts = await publishDuePosts(now);
  return { expired: expired.count, renewalNotices: soon.length, followUps: leads.length, posts };
}

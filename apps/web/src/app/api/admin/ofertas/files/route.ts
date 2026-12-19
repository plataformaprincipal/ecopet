import { prisma } from "@/lib/prisma";
import { OfferError } from "@/lib/offers/errors";
import { asAdmin } from "@/lib/offers/http";
import { MAX_FILE_BYTES } from "@/lib/offers/service";

export const dynamic = "force-dynamic";

/** Arquivo entregue pela equipe ao cliente. */
export const POST = (r: Request) => asAdmin(r, null, async () => {
  const form = await r.formData().catch(() => null);
  const file = form?.get("file");
  const p = await prisma.offerPurchase.findUnique({ where: { id: String(form?.get("purchaseId") ?? "") } });
  if (!p || p.status !== "AWAITING_TEAM") throw new OfferError("NOT_WAITING", "Esta compra não está na fila da equipe.", 409);
  if (!(file instanceof File) || !file.size) throw new OfferError("VALIDATION", "Arquivo não enviado.");
  if (file.size > MAX_FILE_BYTES) throw new OfferError("FILE_TOO_LARGE", "O arquivo passa de 4 MB.");
  const row = await prisma.offerFile.create({ data: { purchaseId: p.id, userId: p.userId, role: "OUTPUT", name: file.name.slice(0, 120), mimeType: file.type || "application/octet-stream", sizeBytes: file.size, data: new Uint8Array(await file.arrayBuffer()) }, select: { id: true, name: true } });
  return { file: row };
});

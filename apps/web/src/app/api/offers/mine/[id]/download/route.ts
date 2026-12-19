import QRCode from "qrcode";
import { requireAuth } from "@/lib/auth/guards";
import { offerFailure } from "@/lib/offers/http";
import { OfferError } from "@/lib/offers/errors";
import { renderPurchase } from "@/lib/offers/execute";
import { ownedPurchase } from "@/lib/offers/service";
import { SITE_URL } from "@/lib/seo/site-url";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
type Ctx = { params: Promise<{ id: string }> };
const TYPES = { pdf: "application/pdf", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", qr: "image/png" } as const;

/** Arquivo gerado na hora a partir do resultado salvo; só o dono baixa. */
export async function GET(request: Request, ctx: Ctx) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;
  const { id } = await ctx.params;
  const format = new URL(request.url).searchParams.get("format") as keyof typeof TYPES;
  try {
    const p = await ownedPurchase(user.id, id);
    if (!(format in TYPES) || !["DELIVERED", "ACTIVE", "EXPIRED"].includes(p.status) || !p.deliveredAt) throw new OfferError("NOT_READY", "O arquivo ainda não está pronto.", 409);
    const bytes = format === "qr" ? await QRCode.toBuffer(`${SITE_URL}/pagina/${p.id}`, { width: 1024, margin: 2 }) : await renderPurchase(p, format);
    return new Response(new Uint8Array(bytes), {
      headers: { "Content-Type": TYPES[format], "Content-Disposition": `attachment; filename="eccopet-${p.sku.toLowerCase()}-${p.id.slice(-6)}.${format === "qr" ? "png" : format}"`, "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    return offerFailure(e);
  }
}

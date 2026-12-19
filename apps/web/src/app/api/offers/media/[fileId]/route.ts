import { getCurrentUser } from "@/lib/auth";
import { hasElevatedAdminAccess } from "@/lib/admin/security/mfa-check";
import { prisma } from "@/lib/prisma";
import { isPublicPage } from "@/lib/offers/pages";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ fileId: string }> };
const INLINE = new Set(["image/jpeg", "image/png"]);

/** Arquivo de oferta: público só em anúncio aprovado ou página compartilhada; senão, dono ou Admin. */
export async function GET(_request: Request, ctx: Ctx) {
  const { fileId } = await ctx.params;
  const file = await prisma.offerFile.findUnique({ where: { id: fileId }, include: { purchase: { include: { placements: { select: { status: true, imageUrl: true } } } } } });
  const missing = new Response("Not found", { status: 404 });
  if (!file) return missing;
  const image = INLINE.has(file.mimeType);
  const ad = file.purchase.placements.some((p) => p.status === "APPROVED" && p.imageUrl?.endsWith(file.id));
  const open = image && file.role === "INPUT" && (ad || isPublicPage(file.purchase));
  if (!open) {
    const user = await getCurrentUser().catch(() => null);
    if (!user || (user.id !== file.userId && !(await hasElevatedAdminAccess(user)))) return missing;
  }
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": image || file.mimeType === "application/pdf" ? file.mimeType : "application/octet-stream",
      "Content-Disposition": `${image ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      "Cache-Control": open ? "public, max-age=300" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

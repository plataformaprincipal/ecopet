import { z } from "zod";
import { asUser } from "@/lib/offers/http";
import { OfferError } from "@/lib/offers/errors";
import { addFile, removeFile } from "@/lib/offers/service";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return asUser(request, null, async (user) => {
    const file = (await request.formData().catch(() => null))?.get("file");
    if (!(file instanceof File)) throw new OfferError("VALIDATION", "Arquivo não enviado.");
    return { file: await addFile(user.id, id, { name: file.name || "arquivo", mimeType: file.type, data: Buffer.from(await file.arrayBuffer()) }) };
  });
}

export async function DELETE(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return asUser(request, z.object({ fileId: z.string().max(60) }), async (user, body) => {
    await removeFile(user.id, id, body.fileId);
    return { removed: true };
  });
}

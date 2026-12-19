import { apiFailure, apiSuccess } from "@/lib/api-response";
import { loadPublicPet } from "@/lib/client/lost-pet";

export const dynamic = "force-dynamic";

/** GET /api/public/pets/[slug]: página do QR Code do pet. */
export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const pet = await loadPublicPet((await context.params).slug.slice(0, 120));
  return pet ? apiSuccess({ pet }) : apiFailure("NOT_FOUND", "Pet não encontrado.", 404);
}

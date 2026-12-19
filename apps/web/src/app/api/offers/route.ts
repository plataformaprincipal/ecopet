import { apiSuccess } from "@/lib/api-response";
import { getCurrentUser } from "@/lib/auth";
import { storefront } from "@/lib/offers/catalog";

export const dynamic = "force-dynamic";

/** GET /api/offers?family=SUB,DRE: vitrine pública. */
export async function GET(request: Request) {
  const families = (new URL(request.url).searchParams.get("family") ?? "").split(",").filter((f) => /^[A-Z]{3}$/.test(f));
  const user = await getCurrentUser().catch(() => null);
  return apiSuccess({ offers: await storefront({ families, userId: user?.id }), signedIn: Boolean(user), role: user?.role ?? null });
}

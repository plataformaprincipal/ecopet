import { NextResponse } from "next/server";
import { queryPublicPartners, queryPublicProducts, queryPublicServices } from "@/lib/marketplace/public-query";
import { authenticateApiCall } from "@/lib/offers/api-keys";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ resource: string }> };

/**
 * API pública EccoPet (planos APX e planos com API).
 * GET /api/v1/{products|services|partners|status}, Authorization: Bearer <chave>.
 * Só expõe o que já é público no marketplace.
 */
export async function GET(request: Request, ctx: Ctx) {
  const { resource } = await ctx.params;
  if (!["products", "services", "partners", "status"].includes(resource)) return NextResponse.json({ error: { code: "NOT_FOUND", message: "Recurso não encontrado." } }, { status: 404 });
  const auth = await authenticateApiCall(request);
  if (!auth.ok) return NextResponse.json({ error: { code: auth.code, message: auth.message } }, { status: auth.status });
  const q = new URL(request.url).searchParams;
  const page = Math.max(1, Math.trunc(Number(q.get("page"))) || 1);
  const pageSize = Math.min(50, Math.max(1, Math.trunc(Number(q.get("pageSize"))) || 20));
  const filters = { q: q.get("q")?.slice(0, 100) || undefined, city: q.get("city")?.slice(0, 80) || undefined, state: q.get("state")?.slice(0, 2) || undefined, page, pageSize };
  const data =
    resource === "products" ? await queryPublicProducts(filters)
    : resource === "services" ? await queryPublicServices(filters)
    : resource === "partners" ? await queryPublicPartners(filters)
    : { status: "ok" };
  return NextResponse.json({ data }, { headers: { "X-Quota-Remaining": String(auth.remaining), "Cache-Control": "no-store" } });
}

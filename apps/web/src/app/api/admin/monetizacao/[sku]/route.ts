import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth/guards";
import { allowedTargets } from "@/lib/monetization/lifecycle";
import { getSkuState, listSkuEvents } from "@/lib/monetization/registry";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ sku: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { sku } = await ctx.params;
  const { error } = await requireAdmin({ path: `/api/admin/monetizacao/${sku}` });
  if (error) return error;
  const state = await getSkuState(decodeURIComponent(sku));
  if (!state) return apiFailure("SKU_UNKNOWN", "SKU não encontrado.", 404);
  const history = await listSkuEvents(state.sku);
  return apiSuccess({ state, allowedTargets: allowedTargets(state.lifecycle), ...history });
}

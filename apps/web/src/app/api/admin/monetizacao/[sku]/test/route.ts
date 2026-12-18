import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth/guards";
import { isMissingTable, MonetizationError } from "@/lib/monetization/registry";
import { runTestLab } from "@/lib/monetization/test-lab";

export const dynamic = "force-dynamic";
export const maxDuration = 120;
type Ctx = { params: Promise<{ sku: string }> };

const Body = z.object({ real: z.boolean().optional() });

export async function POST(req: Request, ctx: Ctx) {
  const { sku } = await ctx.params;
  const { user, error } = await requireAdmin({ path: `/api/admin/monetizacao/${sku}/test` });
  if (error || !user) return error!;
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return apiFailure("INVALID_BODY", "Dados inválidos.", 400);
  try {
    const out = await runTestLab({ sku: decodeURIComponent(sku), actorId: user.id, real: Boolean(parsed.data.real) });
    return apiSuccess(out);
  } catch (e) {
    if (isMissingTable(e)) return apiFailure("REGISTRY_NOT_MIGRATED", "REGISTRY_NOT_MIGRATED", 503);
    if (e instanceof MonetizationError) return apiFailure(e.code, e.code, e.status);
    if (e instanceof Error && e.message === "SKU_UNKNOWN") return apiFailure("SKU_UNKNOWN", "SKU_UNKNOWN", 404);
    throw e;
  }
}

import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth/guards";
import { MonetizationError, transitionSku } from "@/lib/monetization/registry";
import { LIFECYCLE_STATES } from "@/lib/monetization/types";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ sku: string }> };

const Body = z.object({ to: z.enum(LIFECYCLE_STATES), reason: z.string().trim().max(1000).optional().nullable() });

export async function POST(req: Request, ctx: Ctx) {
  const { sku } = await ctx.params;
  const { user, error } = await requireAdmin({ path: `/api/admin/monetizacao/${sku}/transition` });
  if (error || !user) return error!;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiFailure("INVALID_BODY", "Dados inválidos.", 400);
  try {
    const state = await transitionSku({
      sku: decodeURIComponent(sku),
      to: parsed.data.to,
      actorId: user.id,
      reason: parsed.data.reason ?? null,
    });
    return apiSuccess({ state });
  } catch (e) {
    if (e instanceof MonetizationError) return apiFailure(e.code, e.code, e.status);
    throw e;
  }
}

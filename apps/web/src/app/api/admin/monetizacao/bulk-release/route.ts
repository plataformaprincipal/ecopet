import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth/guards";
import { isMissingTable } from "@/lib/monetization/registry";
import { listReleasable, releaseSku } from "@/lib/monetization/bulk-release";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const PATH = "/api/admin/monetizacao/bulk-release";

/** Ofertas com executor que ainda não estão à venda. */
export async function GET() {
  const { error } = await requireAdmin({ path: PATH });
  if (error) return error;
  return apiSuccess({ rows: await listReleasable() });
}

/** Testa de verdade e, se passar, libera UMA oferta. */
export async function POST(request: Request) {
  const { user, error } = await requireAdmin({ path: PATH });
  if (error || !user) return error!;
  const body = z.object({ sku: z.string().max(20) }).safeParse(await request.json().catch(() => null));
  if (!body.success) return apiFailure("INVALID_BODY", "INVALID_BODY", 400);
  try {
    return apiSuccess({ row: await releaseSku({ sku: body.data.sku, actorId: user.id, reason: "Liberação pelo Admin após Test Lab real aprovado" }) });
  } catch (e) {
    if (isMissingTable(e)) return apiFailure("REGISTRY_NOT_MIGRATED", "REGISTRY_NOT_MIGRATED", 503);
    throw e;
  }
}

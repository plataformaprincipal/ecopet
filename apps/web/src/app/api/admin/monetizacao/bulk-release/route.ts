import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth/guards";
import { isMissingTable } from "@/lib/monetization/registry";
import { bulkReleaseReady } from "@/lib/monetization/bulk-release";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST() {
  const { user, error } = await requireAdmin({ path: "/api/admin/monetizacao/bulk-release" });
  if (error || !user) return error!;
  try {
    const rows = await bulkReleaseReady({ actorId: user.id, reason: "Liberação em lote pelo Admin após Test Lab real aprovado" });
    return apiSuccess({ rows, activated: rows.filter((r) => r.activated).length });
  } catch (e) {
    if (isMissingTable(e)) return apiFailure("REGISTRY_NOT_MIGRATED", "REGISTRY_NOT_MIGRATED", 503);
    throw e;
  }
}

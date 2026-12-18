import { apiSuccess } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth/guards";
import { listSkuStates } from "@/lib/monetization/registry";

export const dynamic = "force-dynamic";

export async function GET() {
  const { error } = await requireAdmin({ path: "/api/admin/monetizacao" });
  if (error) return error;
  const { rows, migrated } = await listSkuStates();
  const byLifecycle: Record<string, number> = {};
  const byExecutor: Record<string, number> = {};
  for (const r of rows) {
    byLifecycle[r.lifecycle] = (byLifecycle[r.lifecycle] ?? 0) + 1;
    byExecutor[r.executor] = (byExecutor[r.executor] ?? 0) + 1;
  }
  return apiSuccess({ rows, migrated, counts: { total: rows.length, byLifecycle, byExecutor } });
}

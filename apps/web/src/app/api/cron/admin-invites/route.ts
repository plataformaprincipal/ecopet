import { timingSafeEqual } from "crypto";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { recordCronRun } from "@/lib/admin/it-center/cron-log";
import { sendPendingAdminInvites } from "@/lib/admin/security/invites";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const a = Buffer.from(request.headers.get("authorization") ?? "");
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** GET /api/cron/admin-invites: envia os convites do Admin que ainda estão na fila. */
export async function GET(request: Request) {
  if (!process.env.CRON_SECRET?.trim()) return apiFailure("CRON_SECRET_MISSING", "CRON_SECRET não configurado.", 503);
  if (!authorized(request)) return apiFailure("UNAUTHORIZED", "Não autorizado.", 401);
  return recordCronRun("admin-invites", async () => {
    const sent = await sendPendingAdminInvites();
    return apiSuccess({ sent: sent.filter((s) => s.ok).length, failed: sent.filter((s) => !s.ok).length });
  });
}

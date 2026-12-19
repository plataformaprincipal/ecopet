import { timingSafeEqual } from "crypto";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { recordCronRun } from "@/lib/admin/it-center/cron-log";
import { checkStuckPayments } from "@/lib/alerts/stuck-payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * GET /api/cron/payment-alerts
 * Chamado pelo Vercel Cron (Authorization: Bearer CRON_SECRET) ou por um
 * agendador externo com o mesmo header. Avisa o dono sobre pagamentos travados.
 */
export async function GET(request: Request) {
  if (!process.env.CRON_SECRET?.trim()) {
    return apiFailure("CRON_SECRET_MISSING", "CRON_SECRET não configurado.", 503);
  }
  if (!authorized(request)) {
    return apiFailure("UNAUTHORIZED", "Não autorizado.", 401);
  }
  return recordCronRun("payment-alerts", async () => {
    const report = await checkStuckPayments();
    return apiSuccess({
      processing: report.processing.length,
      approvedNotPaid: report.approvedNotPaid.length,
      alerted: report.alerted,
    });
  });
}

import { timingSafeEqual } from "crypto";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { recordCronRun } from "@/lib/admin/it-center/cron-log";
import { runDailyAutomations } from "@/lib/automations/daily";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * GET /api/cron/daily-automations
 * Vercel Cron diário (Authorization: Bearer CRON_SECRET): lembrete de vacina,
 * carrinho abandonado e conciliação com o Mercado Pago.
 */
export async function GET(request: Request) {
  if (!process.env.CRON_SECRET?.trim()) {
    return apiFailure("CRON_SECRET_MISSING", "CRON_SECRET não configurado.", 503);
  }
  if (!authorized(request)) {
    return apiFailure("UNAUTHORIZED", "Não autorizado.", 401);
  }
  return recordCronRun("daily-automations", async () => apiSuccess(await runDailyAutomations()));
}

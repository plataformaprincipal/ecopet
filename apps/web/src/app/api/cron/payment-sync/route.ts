import { timingSafeEqual } from "crypto";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { recordCronRun } from "@/lib/admin/it-center/cron-log";
import { syncOpenMercadoPagoPayments } from "@/lib/mercado-pago/sync-open-payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const a = Buffer.from(request.headers.get("authorization") ?? "");
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** GET /api/cron/payment-sync: confirma no Mercado Pago os pagamentos em aberto (Pix, boleto, cartão em análise). */
export async function GET(request: Request) {
  if (!process.env.CRON_SECRET?.trim()) return apiFailure("CRON_SECRET_MISSING", "CRON_SECRET não configurado.", 503);
  if (!authorized(request)) return apiFailure("UNAUTHORIZED", "Não autorizado.", 401);
  return recordCronRun("payment-sync", async () => apiSuccess(await syncOpenMercadoPagoPayments()));
}

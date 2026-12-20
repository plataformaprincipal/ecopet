import { timingSafeEqual } from "crypto";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { notifyOwner } from "@/lib/alerts/owner-alerts";
import { recordCronRun } from "@/lib/admin/it-center/cron-log";
import { DAILY_LIVE_CHECKS, runLiveCheck } from "@/lib/ai/live-check";
import { writeIntegrationLog } from "@/lib/integrations/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Produção: só o agendador, com CRON_SECRET. Prévia: já fica atrás do login da Vercel, e é onde
 * se valida um modelo novo antes de publicar.
 */
function authorized(request: Request): boolean {
  if (process.env.VERCEL_ENV === "preview") return true;
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const a = Buffer.from(request.headers.get("authorization") ?? "");
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** GET /api/cron/ai-check: chama a OpenAI de verdade e avisa o dono se algum recurso parou. */
export async function GET(request: Request) {
  if (!authorized(request)) return apiFailure("UNAUTHORIZED", "Não autorizado.", 401);
  const only = new URL(request.url).searchParams.get("only")?.split(",").filter(Boolean).slice(0, 12);
  if (only?.length) return apiSuccess({ checks: await Promise.all(only.map(runLiveCheck)) });

  return recordCronRun("ai-check", async () => {
    const checks = await Promise.all(DAILY_LIVE_CHECKS.map(runLiveCheck));
    for (const c of checks) {
      await writeIntegrationLog({ integrationName: "ai-check", provider: "openai", action: c.id, status: c.ok ? "OK" : "ERROR", message: c.detail.slice(0, 200), metadata: { durationMs: c.ms } });
    }
    const failed = checks.filter((c) => !c.ok);
    if (failed.length) {
      await notifyOwner({
        severity: "P1",
        title: "Recurso de IA com falha",
        message: failed.map((c) => `${c.id}: ${c.detail}`).join("\n").slice(0, 900),
        dedupeKey: `ai-check:${failed.map((c) => c.id).join(",")}`,
        actionPath: "/admin/ti",
      });
    }
    return apiSuccess({ ok: failed.length === 0, checks });
  });
}

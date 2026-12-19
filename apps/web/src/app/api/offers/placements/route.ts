import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { checkDistributedRateLimit } from "@/lib/rate-limit";
import { recordPlacementEvent, servePlacements } from "@/lib/offers/placements";

export const dynamic = "force-dynamic";
const Slot = z.enum(["FEED", "MARKETPLACE", "HOME", "CAMPAIGNS"]);

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const slot = Slot.safeParse(q.get("slot"));
  if (!slot.success) return apiFailure("VALIDATION", "Espaço inválido.", 400);
  // Estado escolhido pelo visitante ou, na falta, o estimado pela Vercel a partir do IP.
  const fromIp = request.headers.get("x-vercel-ip-country") === "BR" ? request.headers.get("x-vercel-ip-country-region") : null;
  return apiSuccess({ placements: await servePlacements({ slot: slot.data, category: q.get("category"), region: q.get("region") || fromIp }) });
}

/** Exibição e clique. Cada visitante conta uma vez por hora por anúncio, para o relatório não inflar. */
export async function POST(request: Request) {
  const body = z.object({ id: z.string().max(60), event: z.enum(["impression", "click"]) }).safeParse(await request.json().catch(() => null));
  if (!body.success) return apiFailure("VALIDATION", "Evento inválido.", 400);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const fresh = await checkDistributedRateLimit(`ad:${body.data.event}:${body.data.id}:${ip}`, 1, 3_600_000);
  if (fresh) await recordPlacementEvent(body.data.id, body.data.event);
  return apiSuccess({ counted: fresh });
}

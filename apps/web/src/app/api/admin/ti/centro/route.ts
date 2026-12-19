import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAdminPermission } from "@/lib/admin/erp/access";
import { IT_CHECK_IDS, latestItChecks, runItChecks } from "@/lib/admin/it-center/checks";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const PATH = "/api/admin/ti/centro";

/** GET: última verificação gravada de cada item e histórico curto. */
export async function GET() {
  const { error } = await requireAdminPermission("ti", "view", PATH);
  if (error) return error;
  return apiSuccess({ ids: IT_CHECK_IDS, ...(await latestItChecks()) });
}

const Body = z.object({ ids: z.array(z.enum(IT_CHECK_IDS as [string, ...string[]])).max(20).optional() });

/** POST: roda as verificações reais agora (todas ou as escolhidas) e grava o resultado. */
export async function POST(req: Request) {
  const { user, error } = await requireAdminPermission("ti", "configure", PATH);
  if (error || !user) return error!;
  const parsed = Body.safeParse((await req.json().catch(() => ({}))) ?? {});
  if (!parsed.success) return apiFailure("INVALID_BODY", "INVALID_BODY", 400);
  return apiSuccess({ results: await runItChecks(user.id, parsed.data.ids) });
}

import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAdminPermission } from "@/lib/admin/erp/access";
import { ApArError } from "@/lib/finance/ap-ar-errors";
import { closePeriod, listClosings, reopenPeriod } from "@/lib/finance/dre";

export const dynamic = "force-dynamic";
const PATH = "/api/admin/contabil/fechamentos";

export async function GET() {
  const { error } = await requireAdminPermission("contabil", "view", PATH);
  if (error) return error;
  return apiSuccess({ closings: await listClosings() });
}

const Close = z.object({ period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), notes: z.string().trim().max(2000).optional().nullable() });

/** POST: fecha um mês já encerrado (grava snapshot + hash; bloqueia lançamentos naquele mês). */
export async function POST(req: Request) {
  const { user, error } = await requireAdminPermission("contabil", "approve", PATH);
  if (error || !user) return error!;
  const parsed = Close.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiFailure("INVALID_BODY", "INVALID_BODY", 400);
  try {
    return apiSuccess({ row: await closePeriod(parsed.data.period, user.id, parsed.data.notes) }, 201);
  } catch (e) {
    if (e instanceof ApArError) return apiFailure(e.code, e.code, e.status);
    if ((e as { code?: string })?.code === "P2002") return apiFailure("ALREADY_CLOSED", "ALREADY_CLOSED", 409);
    throw e;
  }
}

const Reopen = z.object({ id: z.string().min(1).max(60), reason: z.string().trim().min(10).max(1000) });

/** PATCH: reabre com motivo. O fechamento antigo fica no histórico com quem e por quê. */
export async function PATCH(req: Request) {
  const { user, error } = await requireAdminPermission("contabil", "approve", PATH);
  if (error || !user) return error!;
  const parsed = Reopen.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiFailure("INVALID_BODY", "INVALID_BODY", 400);
  try {
    return apiSuccess({ row: await reopenPeriod(parsed.data.id, parsed.data.reason, user.id) });
  } catch (e) {
    if (e instanceof ApArError) return apiFailure(e.code, e.code, e.status);
    throw e;
  }
}

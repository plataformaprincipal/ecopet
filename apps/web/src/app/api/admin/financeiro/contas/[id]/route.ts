import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAdminPermission } from "@/lib/admin/erp/access";
import { ApArError, cancelApAr, reverseApAr, settleApAr } from "@/lib/finance/ap-ar";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

const Body = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("settle"),
    kind: z.enum(["PAYABLE", "RECEIVABLE"]),
    settledAmountCents: z.number().int().positive().optional(),
    settledAt: z.string().min(8).optional(),
    paymentMethod: z.string().trim().min(2).max(60),
    documentRef: z.string().trim().max(200).optional().nullable(),
  }),
  z.object({ action: z.literal("cancel"), kind: z.enum(["PAYABLE", "RECEIVABLE"]), reason: z.string().trim().min(10).max(1000) }),
  z.object({ action: z.literal("reverse"), kind: z.enum(["PAYABLE", "RECEIVABLE"]), reason: z.string().trim().min(10).max(1000) }),
]);

/** POST: baixa, cancelamento (só em aberto) ou estorno por lançamento reverso (só baixada). */
export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const { user, error } = await requireAdminPermission("financeiro", "approve", `/api/admin/financeiro/contas/${id}`);
  if (error || !user) return error!;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiFailure("INVALID_BODY", "INVALID_BODY", 400);
  const b = parsed.data;
  try {
    if (b.action === "settle") {
      const row = await settleApAr(
        b.kind,
        id,
        {
          settledAmountCents: b.settledAmountCents,
          settledAt: b.settledAt ? new Date(b.settledAt) : undefined,
          paymentMethod: b.paymentMethod,
          documentRef: b.documentRef,
        },
        user.id
      );
      return apiSuccess({ row });
    }
    if (b.action === "cancel") return apiSuccess({ row: await cancelApAr(b.kind, id, b.reason, user.id) });
    return apiSuccess({ row: await reverseApAr(b.kind, id, b.reason, user.id) });
  } catch (e) {
    if (e instanceof ApArError) return apiFailure(e.code, e.code, e.status);
    throw e;
  }
}

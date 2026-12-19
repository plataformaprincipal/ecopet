import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { ApArError } from "@/lib/finance/ap-ar-errors";
import { clearStaffAccess, requireAdminPermission, setStaffAccess, updateEmployeeProfile } from "@/lib/admin/erp/access";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ userId: string }> };

const Body = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("profile"),
    jobTitle: z.string().trim().min(2).max(120),
    departmentId: z.string().max(60).optional().nullable(),
    employeeCode: z.string().trim().max(40).optional().nullable(),
    hierarchyLevel: z.number().int().min(1).max(10).optional(),
  }),
  z.object({
    action: z.literal("access"),
    profile: z.string().min(2).max(40),
    overrides: z.record(z.string(), z.record(z.string(), z.boolean())).optional(),
    active: z.boolean(),
    notes: z.string().trim().max(1000).optional().nullable(),
  }),
  z.object({ action: z.literal("clear_access") }),
]);

/** POST: cargo/departamento (rh.edit) ou acesso por pessoa (rh.configure). Tudo auditado. */
export async function POST(req: Request, ctx: Ctx) {
  const { userId } = await ctx.params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiFailure("INVALID_BODY", "INVALID_BODY", 400);
  const b = parsed.data;
  const { user, error } = await requireAdminPermission("rh", b.action === "profile" ? "edit" : "configure", `/api/admin/rh/equipe/${userId}`);
  if (error || !user) return error!;
  try {
    if (b.action === "profile") return apiSuccess({ row: await updateEmployeeProfile(userId, b, user.id) });
    if (b.action === "access") return apiSuccess({ row: await setStaffAccess(userId, b, user.id) });
    return apiSuccess({ row: await clearStaffAccess(userId, user.id) });
  } catch (e) {
    if (e instanceof ApArError) return apiFailure(e.code, e.code, e.status);
    throw e;
  }
}

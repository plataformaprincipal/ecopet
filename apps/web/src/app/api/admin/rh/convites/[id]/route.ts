import { apiFailure, apiSuccess } from "@/lib/api-response";
import { ApArError } from "@/lib/finance/ap-ar-errors";
import { requireAdminPermission } from "@/lib/admin/erp/access";
import { revokeAdminInvite } from "@/lib/admin/security/invites";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

/** DELETE: revoga um convite pendente (rh.create). */
export async function DELETE(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const { user, error } = await requireAdminPermission("rh", "create", `/api/admin/rh/convites/${id}`);
  if (error || !user) return error!;
  try {
    await revokeAdminInvite(id, user.id);
    return apiSuccess({ ok: true });
  } catch (e) {
    if (e instanceof ApArError) return apiFailure(e.code, e.code, e.status);
    throw e;
  }
}

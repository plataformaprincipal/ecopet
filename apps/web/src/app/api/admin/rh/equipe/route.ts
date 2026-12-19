import { apiSuccess } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { listStaff, requireAdminPermission, effectiveFor } from "@/lib/admin/erp/access";
import { ADMIN_ERP_MODULES, ADMIN_ERP_ROLES, ADMIN_PERMISSION_ACTIONS, defaultAdminPermissionMatrix } from "@/lib/admin/erp/permissions";

export const dynamic = "force-dynamic";

/** GET: equipe interna (ADMIN), cargo, departamento, perfil de acesso e permissões efetivas. */
export async function GET() {
  const { user, error } = await requireAdminPermission("rh", "view", "/api/admin/rh/equipe");
  if (error || !user) return error!;
  const [staff, departments, me] = await Promise.all([
    listStaff(),
    prisma.department.findMany({ select: { id: true, name: true, code: true }, orderBy: { name: "asc" } }),
    effectiveFor(user.id),
  ]);
  return apiSuccess({
    me: { id: user.id, canConfigure: me.grants.rh.configure, canEdit: me.grants.rh.edit, canInvite: me.grants.rh.create, profile: me.profile },
    staff,
    departments,
    profiles: ADMIN_ERP_ROLES,
    modules: ADMIN_ERP_MODULES,
    actions: ADMIN_PERMISSION_ACTIONS,
    matrix: defaultAdminPermissionMatrix(),
  });
}

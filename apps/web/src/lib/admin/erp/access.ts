import "server-only";

import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit-log";
import { apiFailure } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth/guards";
import { ApArError } from "@/lib/finance/ap-ar-errors";
import {
  ADMIN_ERP_MODULES,
  ADMIN_ERP_ROLES,
  ADMIN_PERMISSION_ACTIONS,
  defaultAdminPermissionMatrix,
  type AdminErpModule,
  type AdminErpRole,
  type AdminPermissionAction,
} from "@/lib/admin/erp/permissions";
import { adminSecurityEnforced, canGrantProfile } from "@/lib/admin/security/policy";

/**
 * ERP 5: permissões granulares por pessoa no Admin.
 *
 * Admin só para autorizados (19/dez/2026, pedido do dono): ADMIN sem registro ativo em
 * AdminStaffAccess não entra no Admin (modo NONE). Com registro, vale o perfil da matriz + as
 * exceções por pessoa. Entrada na equipe por convite (lib/admin/security/invites.ts).
 * Ninguém altera o próprio acesso. O modo LEGACY_FULL só existe no servidor de teste do CI.
 */

export type Overrides = Partial<Record<AdminErpModule, Partial<Record<AdminPermissionAction, boolean>>>>;
export type Effective = { mode: "LEGACY_FULL" | "NONE" | "PROFILE" | "INACTIVE"; profile: AdminErpRole | null; grants: Record<AdminErpModule, Record<AdminPermissionAction, boolean>> };

const MATRIX = defaultAdminPermissionMatrix();

function blank(value: boolean) {
  return Object.fromEntries(
    ADMIN_ERP_MODULES.map((m) => [m, Object.fromEntries(ADMIN_PERMISSION_ACTIONS.map((a) => [a, value]))])
  ) as Effective["grants"];
}

export function validateOverrides(raw: unknown): Overrides {
  if (raw == null) return {};
  if (typeof raw !== "object" || Array.isArray(raw)) throw new ApArError("INVALID_OVERRIDES");
  const out: Overrides = {};
  for (const [mod, acts] of Object.entries(raw as Record<string, unknown>)) {
    if (!(ADMIN_ERP_MODULES as readonly string[]).includes(mod)) throw new ApArError("INVALID_OVERRIDES");
    if (typeof acts !== "object" || acts === null) throw new ApArError("INVALID_OVERRIDES");
    const row: Partial<Record<AdminPermissionAction, boolean>> = {};
    for (const [act, v] of Object.entries(acts as Record<string, unknown>)) {
      if (!(ADMIN_PERMISSION_ACTIONS as readonly string[]).includes(act) || typeof v !== "boolean") throw new ApArError("INVALID_OVERRIDES");
      row[act as AdminPermissionAction] = v;
    }
    out[mod as AdminErpModule] = row;
  }
  return out;
}

/** Permissões efetivas a partir do registro (função pura). */
export function effectiveFrom(
  record: { profile: string; overrides: unknown; active: boolean } | null,
  enforced = adminSecurityEnforced()
): Effective {
  if (!record) return enforced ? { mode: "NONE", profile: null, grants: blank(false) } : { mode: "LEGACY_FULL", profile: null, grants: blank(true) };
  if (!record.active) return { mode: "INACTIVE", profile: record.profile as AdminErpRole, grants: blank(false) };
  const profile = (ADMIN_ERP_ROLES as readonly string[]).includes(record.profile) ? (record.profile as AdminErpRole) : "LEITURA";
  const base = MATRIX[profile];
  const grants = blank(false);
  for (const m of ADMIN_ERP_MODULES) grants[m] = { ...base[m] };
  let ov: Overrides = {};
  try {
    ov = validateOverrides(record.overrides);
  } catch {
    ov = {};
  }
  for (const [m, acts] of Object.entries(ov)) Object.assign(grants[m as AdminErpModule], acts);
  return { mode: "PROFILE", profile, grants };
}

export async function effectiveFor(userId: string) {
  const rec = await prisma.adminStaffAccess.findUnique({ where: { userId } });
  return effectiveFrom(rec);
}

/** Guard de API: ADMIN ativo + permissão do módulo/ação. Nega com 403 e auditoria. */
export async function requireAdminPermission(module: AdminErpModule, action: AdminPermissionAction, path: string) {
  const guard = await requireAdmin({ path });
  if (guard.error || !guard.user) return guard;
  const eff = await effectiveFor(guard.user.id);
  if (eff.grants[module]?.[action]) return guard;
  void writeAuditLog({
    actorId: guard.user.id,
    action: "VIEW",
    module: "rh",
    resource: "permission_denied",
    resourceId: `${module}.${action}`,
    observation: `Acesso negado a ${module}.${action} em ${path}`,
  }).catch(() => undefined);
  return { user: null, error: apiFailure("PERMISSION_DENIED", "PERMISSION_DENIED", 403) };
}

// ─── RH: equipe interna ───

export async function listStaff() {
  const users = await prisma.user.findMany({
    where: { role: UserRole.ADMIN },
    orderBy: { name: "asc" },
    take: 500,
    select: {
      id: true,
      name: true,
      email: true,
      accountStatus: true,
      createdAt: true,
      gestorProfile: { select: { jobTitle: true, departmentId: true, employeeCode: true, hierarchyLevel: true } },
    },
  });
  const access = await prisma.adminStaffAccess.findMany({ where: { userId: { in: users.map((u) => u.id) } } });
  const byUser = new Map(access.map((a) => [a.userId, a]));
  return users.map((u) => {
    const rec = byUser.get(u.id) ?? null;
    return { ...u, access: rec, effective: effectiveFrom(rec) };
  });
}

async function assertTarget(targetUserId: string, actorId: string) {
  if (targetUserId === actorId) throw new ApArError("CANNOT_CHANGE_OWN_ACCESS", 409);
  const target = await prisma.user.findUnique({ where: { id: targetUserId }, select: { id: true, role: true } });
  if (!target) throw new ApArError("NOT_FOUND", 404);
  if (target.role !== UserRole.ADMIN) throw new ApArError("NOT_STAFF", 409);
}

export async function setStaffAccess(
  targetUserId: string,
  input: { profile: string; overrides?: unknown; active: boolean; notes?: string | null },
  actorId: string
) {
  await assertTarget(targetUserId, actorId);
  if (!(ADMIN_ERP_ROLES as readonly string[]).includes(input.profile)) throw new ApArError("INVALID_PROFILE");
  const actorRec = await prisma.adminStaffAccess.findUnique({ where: { userId: actorId }, select: { profile: true, active: true } });
  if (!canGrantProfile(actorRec?.active ? actorRec.profile : null, input.profile)) throw new ApArError("PROFILE_NOT_ALLOWED", 403);
  const overrides = validateOverrides(input.overrides);
  const before = await prisma.adminStaffAccess.findUnique({ where: { userId: targetUserId } });
  const data = {
    profile: input.profile,
    overrides: overrides as object,
    active: input.active,
    notes: input.notes?.trim() || null,
    updatedById: actorId,
  };
  const after = await prisma.adminStaffAccess.upsert({ where: { userId: targetUserId }, create: { userId: targetUserId, ...data }, update: data });
  await writeAuditLog({
    actorId,
    action: before ? "UPDATE" : "ASSIGN",
    module: "rh",
    resource: "staff_access",
    resourceId: targetUserId,
    entityBefore: before,
    entityAfter: after,
    observation: `Acesso: ${input.profile}${input.active ? "" : " (inativo)"}`,
  });
  return after;
}

/** Tira a pessoa da equipe do Admin (sem registro = sem acesso). Fica registrado quem fez e o que havia antes. */
export async function clearStaffAccess(targetUserId: string, actorId: string) {
  await assertTarget(targetUserId, actorId);
  const before = await prisma.adminStaffAccess.findUnique({ where: { userId: targetUserId } });
  if (!before) return null;
  await prisma.adminStaffAccess.delete({ where: { userId: targetUserId } });
  await writeAuditLog({
    actorId,
    action: "DELETE",
    module: "rh",
    resource: "staff_access",
    resourceId: targetUserId,
    entityBefore: before,
    observation: "Removido da equipe do Admin",
  });
  return before;
}

export async function updateEmployeeProfile(
  targetUserId: string,
  input: { jobTitle: string; departmentId?: string | null; employeeCode?: string | null; hierarchyLevel?: number },
  actorId: string
) {
  const target = await prisma.user.findUnique({ where: { id: targetUserId }, select: { role: true } });
  if (!target) throw new ApArError("NOT_FOUND", 404);
  if (target.role !== UserRole.ADMIN) throw new ApArError("NOT_STAFF", 409);
  if (!input.jobTitle || input.jobTitle.trim().length < 2) throw new ApArError("INVALID_JOB_TITLE");
  if (input.departmentId) {
    const dep = await prisma.department.findUnique({ where: { id: input.departmentId } });
    if (!dep) throw new ApArError("INVALID_DEPARTMENT");
  }
  const level = input.hierarchyLevel ?? 1;
  if (!Number.isInteger(level) || level < 1 || level > 10) throw new ApArError("INVALID_LEVEL");
  const before = await prisma.gestorProfile.findUnique({ where: { userId: targetUserId } });
  const data = {
    jobTitle: input.jobTitle.trim(),
    departmentId: input.departmentId || null,
    employeeCode: input.employeeCode?.trim() || null,
    hierarchyLevel: level,
  };
  const after = await prisma.gestorProfile.upsert({ where: { userId: targetUserId }, create: { userId: targetUserId, ...data }, update: data });
  await writeAuditLog({
    actorId,
    action: before ? "UPDATE" : "CREATE",
    module: "rh",
    resource: "employee_profile",
    resourceId: targetUserId,
    entityBefore: before,
    entityAfter: after,
  });
  return after;
}

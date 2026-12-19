import "server-only";

import { jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { resolveAuthSecret } from "@/lib/auth-secret";
import { ADMIN_MFA_COOKIE, adminSecurityEnforced } from "@/lib/admin/security/policy";

/** Checagens leves usadas pelos guards do Admin (sem e-mail nem templates). */

export async function verifyAdminMfaToken(token: string | undefined, userId: string): Promise<boolean> {
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(resolveAuthSecret()));
    return payload.typ === "admin_mfa" && payload.uid === userId;
  } catch {
    return false;
  }
}

export async function hasAdminMfa(userId: string): Promise<boolean> {
  if (!adminSecurityEnforced()) return true;
  const store = await cookies();
  return verifyAdminMfaToken(store.get(ADMIN_MFA_COOKIE)?.value, userId);
}

/** Admin autorizado = papel ADMIN, conta ativa e registro ativo na equipe. */
export async function isAuthorizedAdmin(userId: string): Promise<boolean> {
  if (!adminSecurityEnforced()) return true;
  const rec = await prisma.adminStaffAccess.findUnique({ where: { userId }, select: { active: true } });
  return Boolean(rec?.active);
}

/**
 * Poderes de administrador fora do /admin (ler conversas e chamados de terceiros,
 * moderar, apagar conteúdo alheio, pós-venda): mesmas exigências do Admin.
 * Papel ADMIN sozinho não basta: precisa do registro ativo na equipe e da
 * verificação em duas etapas desta sessão.
 */
export async function hasElevatedAdminAccess(
  user: { id: string; role?: string | null } | null | undefined
): Promise<boolean> {
  if (!user || user.role !== "ADMIN") return false;
  if (!(await isAuthorizedAdmin(user.id))) return false;
  return hasAdminMfa(user.id);
}

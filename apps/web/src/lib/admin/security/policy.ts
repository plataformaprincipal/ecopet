/**
 * Admin só para autorizados (regras puras, sem banco).
 *
 * - Só entra no Admin quem tem papel ADMIN **e** registro ativo em AdminStaffAccess
 *   (concedido por convite ou por um superadmin).
 * - Toda sessão de Admin exige verificação em duas etapas: um código enviado
 *   automaticamente por e-mail, válido por 10 minutos; a verificação vale 12 horas.
 *
 * A única forma de relaxar é ADMIN_SECURITY_RELAXED=1 fora da Vercel (servidor de teste do CI).
 * Em qualquer deploy da Vercel (Preview ou Produção) as regras sempre valem.
 */

export const ADMIN_MFA_COOKIE = "ecopet-admin-mfa";
export const ADMIN_MFA_TTL_SECONDS = 12 * 60 * 60;
export const ADMIN_MFA_CODE_TTL_MS = 10 * 60 * 1000;
export const ADMIN_MFA_PURPOSE = "ADMIN_MFA";
export const ADMIN_MFA_PATH = "/seguranca-admin/verificar";
export const ADMIN_INVITE_PATH = "/seguranca-admin/convite";
export const ADMIN_INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function adminSecurityEnforced(env: Record<string, string | undefined> = process.env): boolean {
  if (env.VERCEL === "1" || env.VERCEL_ENV) return true;
  return env.ADMIN_SECURITY_RELAXED !== "1";
}

/** Destino seguro depois da verificação: só caminhos internos. */
export function safeNextPath(raw: string | null | undefined, fallback = "/admin"): string {
  if (!raw || typeof raw !== "string") return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return fallback;
  return raw;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

/** Só superadmin concede SUPER_ADMIN ou ADMIN_FULL. */
export function canGrantProfile(actorProfile: string | null, profile: string): boolean {
  if (profile === "SUPER_ADMIN" || profile === "ADMIN_FULL") return actorProfile === "SUPER_ADMIN";
  return true;
}

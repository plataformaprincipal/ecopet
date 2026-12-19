import "server-only";

import crypto from "crypto";
import { SignJWT, jwtVerify } from "jose";
import { AccountStatus, UserRole } from "@prisma/client";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { resolveAuthSecret } from "@/lib/auth-secret";
import { sessionCookieOptions } from "@/lib/auth-session";
import { sendMail } from "@/lib/mail/sender";
import { getAppUrl } from "@/lib/mail/config";
import { getUserEmailLocale } from "@/lib/email/templates/locale";
import { writeAuditLog } from "@/lib/audit-log";
import { checkDistributedRateLimit } from "@/lib/rate-limit";
import { adminMfaEmail } from "@/lib/admin/security/emails";
import {
  ADMIN_MFA_CODE_TTL_MS,
  ADMIN_MFA_COOKIE,
  ADMIN_MFA_PURPOSE,
  ADMIN_MFA_TTL_SECONDS,
  adminSecurityEnforced,
} from "@/lib/admin/security/policy";

/** Verificação em duas etapas do Admin: código por e-mail + cookie assinado ligado ao usuário. */

function secret() {
  return new TextEncoder().encode(resolveAuthSecret());
}

export function hashMfaCode(userId: string, code: string): string {
  return crypto.createHash("sha256").update(`${ADMIN_MFA_PURPOSE}:${userId}:${code.trim()}`).digest("hex");
}

export async function signAdminMfaToken(userId: string, now = Date.now()): Promise<string> {
  return new SignJWT({ uid: userId, typ: "admin_mfa" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt(Math.floor(now / 1000))
    .setExpirationTime(Math.floor(now / 1000) + ADMIN_MFA_TTL_SECONDS)
    .sign(secret());
}

export async function verifyAdminMfaToken(token: string | undefined, userId: string): Promise<boolean> {
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, secret());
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

export type SendResult = "SENT" | "RECENT" | "RATE_LIMIT" | "NOT_AUTHORIZED";

/** Só no servidor de teste do CI (nunca na Vercel): devolve o código para o teste automatizado. */
export function exposeTestCode(env: Record<string, string | undefined> = process.env): boolean {
  return env.AUTH_TEST_EXPOSE_OTP === "1" && env.VERCEL !== "1" && !env.VERCEL_ENV && env.ECOPET_STABLE_TEST_SERVER === "1";
}

export async function sendAdminMfaCode(userId: string, opts: { force?: boolean } = {}): Promise<SendResult> {
  return (await sendAdminMfaCodeDetailed(userId, opts)).result;
}

export async function sendAdminMfaCodeDetailed(userId: string, opts: { force?: boolean } = {}): Promise<{ result: SendResult; testCode?: string }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, role: true, accountStatus: true, preferences: true },
  });
  if (!user || user.role !== UserRole.ADMIN || user.accountStatus !== AccountStatus.ACTIVE) return { result: "NOT_AUTHORIZED" };
  if (!(await isAuthorizedAdmin(userId))) return { result: "NOT_AUTHORIZED" };

  const latest = await prisma.verificationCode.findFirst({
    where: { userId, purpose: ADMIN_MFA_PURPOSE, used: false, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (latest && !opts.force && Date.now() - latest.createdAt.getTime() < 60_000) return { result: "RECENT" };
  if (!(await checkDistributedRateLimit(`admin-mfa:send:${userId}`, 6, 15 * 60 * 1000))) return { result: "RATE_LIMIT" };

  const code = String(crypto.randomInt(100000, 1000000));
  await prisma.$transaction([
    prisma.verificationCode.updateMany({ where: { userId, purpose: ADMIN_MFA_PURPOSE, used: false }, data: { used: true } }),
    prisma.verificationCode.create({
      data: { userId, purpose: ADMIN_MFA_PURPOSE, code: hashMfaCode(userId, code), expiresAt: new Date(Date.now() + ADMIN_MFA_CODE_TTL_MS) },
    }),
  ]);
  const mail = adminMfaEmail(getUserEmailLocale(user.preferences), getAppUrl(), code);
  if (exposeTestCode()) {
    // Servidor de teste do CI não tem SMTP: o código volta para o teste.
    await sendMail({ to: user.email, ...mail }).catch(() => undefined);
    return { result: "SENT", testCode: code };
  }
  await sendMail({ to: user.email, ...mail });
  return { result: "SENT" };
}

export type VerifyResult = "OK" | "INVALID" | "EXPIRED" | "RATE_LIMIT" | "NOT_AUTHORIZED";

export async function verifyAdminMfaCode(userId: string, code: string): Promise<VerifyResult> {
  if (!(await isAuthorizedAdmin(userId))) return "NOT_AUTHORIZED";
  if (!(await checkDistributedRateLimit(`admin-mfa:verify:${userId}`, 8, 15 * 60 * 1000))) return "RATE_LIMIT";
  if (!/^\d{6}$/.test(code.trim())) return "INVALID";
  const latest = await prisma.verificationCode.findFirst({
    where: { userId, purpose: ADMIN_MFA_PURPOSE, used: false },
    orderBy: { createdAt: "desc" },
  });
  if (!latest) return "EXPIRED";
  if (latest.expiresAt.getTime() < Date.now()) return "EXPIRED";
  const a = Buffer.from(latest.code);
  const b = Buffer.from(hashMfaCode(userId, code));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    void writeAuditLog({ actorId: userId, action: "LOGIN", module: "seguranca", resource: "admin_mfa", resourceId: userId, observation: "Código do Admin incorreto" }).catch(() => undefined);
    return "INVALID";
  }
  const claimed = await prisma.verificationCode.updateMany({ where: { id: latest.id, used: false }, data: { used: true } });
  if (claimed.count !== 1) return "EXPIRED";
  const store = await cookies();
  const base = sessionCookieOptions();
  store.set(ADMIN_MFA_COOKIE, await signAdminMfaToken(userId), { ...base, maxAge: ADMIN_MFA_TTL_SECONDS });
  void writeAuditLog({ actorId: userId, action: "LOGIN", module: "seguranca", resource: "admin_mfa", resourceId: userId, observation: "Verificação em duas etapas do Admin concluída" }).catch(() => undefined);
  return "OK";
}

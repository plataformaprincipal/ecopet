import "server-only";

import crypto from "crypto";
import { AccountStatus, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit-log";
import { sendMail } from "@/lib/mail/sender";
import { getAppUrl } from "@/lib/mail/config";
import { resolveEmailLocale, type EmailLocale } from "@/lib/email/templates/locale";
import { resolveStaticMessage } from "@/lib/i18n/resolver";
import type { TranslationKey } from "@/lib/i18n/types";
import type { LocaleCode } from "@/i18n/locales/registry";
import { ApArError } from "@/lib/finance/ap-ar-errors";
import { ADMIN_ERP_ROLES } from "@/lib/admin/erp/permissions";
import { adminInviteEmail } from "@/lib/admin/security/emails";
import { hashPassword } from "@/lib/auth";
import { validateStrongPassword } from "@/lib/password/validate-strong-password";
import { ADMIN_INVITE_PATH, ADMIN_INVITE_TTL_MS, canGrantProfile, isValidEmail, normalizeEmail } from "@/lib/admin/security/policy";

/**
 * Convites para a equipe do Admin. O link leva um token aleatório; o banco guarda só o hash.
 * Aceitar exige estar logado com o mesmo e-mail do convite. Ao aceitar, a conta vira ADMIN e
 * ganha o perfil do convite em AdminStaffAccess. Tudo fica na auditoria.
 */

export function hashInviteToken(token: string): string {
  return crypto.createHash("sha256").update(`admin_invite:${token}`).digest("hex");
}

export function inviteStatus(inv: { acceptedAt: Date | null; revokedAt: Date | null; expiresAt: Date }, now = new Date()) {
  if (inv.acceptedAt) return "ACCEPTED" as const;
  if (inv.revokedAt) return "REVOKED" as const;
  if (inv.expiresAt.getTime() < now.getTime()) return "EXPIRED" as const;
  return "PENDING" as const;
}

export function inviteLink(token: string) {
  return `${getAppUrl().replace(/\/$/, "")}${ADMIN_INVITE_PATH}?token=${encodeURIComponent(token)}`;
}

function profileLabel(locale: EmailLocale, profile: string) {
  return resolveStaticMessage(locale as LocaleCode, `erp.rh.p.${profile}` as TranslationKey) ?? profile;
}

async function deliver(email: string, profile: string, token: string) {
  const existing = await prisma.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } }, select: { preferences: true } });
  const prefs = existing?.preferences as Record<string, unknown> | null | undefined;
  const a11y = prefs?.a11y as { locale?: string } | undefined;
  const locale = resolveEmailLocale(a11y?.locale ?? null);
  const mail = adminInviteEmail(locale, getAppUrl(), inviteLink(token), profileLabel(locale, profile));
  await sendMail({ to: email, ...mail });
}

export async function createAdminInvite(input: { email: string; profile: string }, actor: { id: string; profile: string | null }) {
  const email = normalizeEmail(input.email ?? "");
  if (!isValidEmail(email)) throw new ApArError("INVALID_EMAIL");
  if (!(ADMIN_ERP_ROLES as readonly string[]).includes(input.profile)) throw new ApArError("INVALID_PROFILE");
  if (!canGrantProfile(actor.profile, input.profile)) throw new ApArError("PROFILE_NOT_ALLOWED", 403);

  const token = crypto.randomBytes(32).toString("base64url");
  // Um convite pendente por e-mail: os anteriores são revogados (fica registrado).
  await prisma.adminInvite.updateMany({
    where: { email, acceptedAt: null, revokedAt: null },
    data: { revokedAt: new Date(), revokedById: actor.id },
  });
  const invite = await prisma.adminInvite.create({
    data: {
      email,
      profile: input.profile,
      tokenHash: hashInviteToken(token),
      invitedById: actor.id,
      expiresAt: new Date(Date.now() + ADMIN_INVITE_TTL_MS),
    },
  });
  await deliver(email, input.profile, token);
  const sent = await prisma.adminInvite.update({ where: { id: invite.id }, data: { lastSentAt: new Date() } });
  await writeAuditLog({
    actorId: actor.id,
    action: "CREATE",
    module: "rh",
    resource: "admin_invite",
    resourceId: invite.id,
    entityAfter: { email, profile: input.profile, expiresAt: invite.expiresAt },
    observation: `Convite para o Admin enviado (${input.profile})`,
  });
  return sent;
}

export async function revokeAdminInvite(id: string, actorId: string) {
  const res = await prisma.adminInvite.updateMany({ where: { id, acceptedAt: null, revokedAt: null }, data: { revokedAt: new Date(), revokedById: actorId } });
  if (res.count !== 1) throw new ApArError("INVITE_NOT_PENDING", 409);
  await writeAuditLog({ actorId, action: "UPDATE", module: "rh", resource: "admin_invite", resourceId: id, observation: "Convite revogado" });
}

export async function listAdminInvites() {
  const rows = await prisma.adminInvite.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  return rows.map((r) => ({
    id: r.id,
    email: r.email,
    profile: r.profile,
    status: inviteStatus(r),
    createdAt: r.createdAt,
    expiresAt: r.expiresAt,
    acceptedAt: r.acceptedAt,
  }));
}

export async function lookupInvite(token: string) {
  if (!token || token.length < 20) return null;
  const inv = await prisma.adminInvite.findUnique({ where: { tokenHash: hashInviteToken(token) } });
  if (!inv) return null;
  return { id: inv.id, email: inv.email, profile: inv.profile, status: inviteStatus(inv), expiresAt: inv.expiresAt };
}

export async function acceptAdminInvite(token: string, userId: string) {
  const inv = await prisma.adminInvite.findUnique({ where: { tokenHash: hashInviteToken(token) } });
  if (!inv) throw new ApArError("INVITE_NOT_FOUND", 404);
  const status = inviteStatus(inv);
  if (status !== "PENDING") throw new ApArError(`INVITE_${status}`, 409);
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, role: true, accountStatus: true } });
  if (!user) throw new ApArError("NOT_FOUND", 404);
  if (normalizeEmail(user.email) !== inv.email) throw new ApArError("INVITE_EMAIL_MISMATCH", 403);
  if (user.accountStatus === AccountStatus.SUSPENDED || user.accountStatus === AccountStatus.REJECTED) throw new ApArError("ACCOUNT_BLOCKED", 403);

  const before = await prisma.adminStaffAccess.findUnique({ where: { userId } });
  await prisma.$transaction(async (tx) => {
    const claimed = await tx.adminInvite.updateMany({
      where: { id: inv.id, acceptedAt: null, revokedAt: null },
      data: { acceptedAt: new Date(), acceptedById: userId },
    });
    if (claimed.count !== 1) throw new ApArError("INVITE_ACCEPTED", 409);
    await tx.user.update({ where: { id: userId }, data: { role: UserRole.ADMIN, accountStatus: AccountStatus.ACTIVE } });
    const data = { profile: inv.profile, active: true, updatedById: inv.invitedById, notes: `Convite ${inv.id}` };
    await tx.adminStaffAccess.upsert({ where: { userId }, create: { userId, overrides: {}, ...data }, update: data });
  });
  await writeAuditLog({
    actorId: userId,
    action: "ASSIGN",
    module: "rh",
    resource: "admin_invite",
    resourceId: inv.id,
    entityBefore: { role: user.role, accountStatus: user.accountStatus, access: before },
    entityAfter: { role: "ADMIN", profile: inv.profile },
    observation: `Convite aceito: entrou no Admin como ${inv.profile}`,
  });
  return { profile: inv.profile };
}

/**
 * Convite pelo link do e-mail: a pessoa cria a senha e já entra, tendo conta ou não.
 * O link chegou no e-mail convidado, então ele comprova o e-mail (fator do e-mail).
 * Conta existente: a senha é trocada. Sem conta: cria a conta já ativa.
 */
export async function acceptAdminInviteWithPassword(token: string, password: string) {
  const inv = await prisma.adminInvite.findUnique({ where: { tokenHash: hashInviteToken(token) } });
  if (!inv) throw new ApArError("INVITE_NOT_FOUND", 404);
  const status = inviteStatus(inv);
  if (status !== "PENDING") throw new ApArError(`INVITE_${status}`, 409);
  const existing = await prisma.user.findFirst({
    where: { email: { equals: inv.email, mode: "insensitive" } },
    select: { id: true, name: true, accountStatus: true },
  });
  if (existing && (existing.accountStatus === AccountStatus.SUSPENDED || existing.accountStatus === AccountStatus.REJECTED)) {
    throw new ApArError("ACCOUNT_BLOCKED", 403);
  }
  const check = validateStrongPassword(password, { email: inv.email, name: existing?.name });
  if (!check.valid) throw new ApArError("WEAK_PASSWORD", 400);
  const passwordHash = await hashPassword(password);
  const now = new Date();
  const user = existing
    ? await prisma.user.update({
        where: { id: existing.id },
        data: { passwordHash, passwordChangedAt: now, failedLoginAttempts: 0, lockedUntil: null, mustChangePassword: false, isVerified: true },
        select: { id: true },
      })
    : await prisma.user.create({
        data: {
          email: inv.email,
          name: inv.email.split("@")[0] || "Admin",
          passwordHash,
          passwordChangedAt: now,
          role: UserRole.ADMIN,
          accountStatus: AccountStatus.ACTIVE,
          isVerified: true,
        },
        select: { id: true },
      });
  await writeAuditLog({
    actorId: user.id,
    action: existing ? "UPDATE" : "CREATE",
    module: "rh",
    resource: "admin_invite",
    resourceId: inv.id,
    observation: existing ? "Senha definida pelo link do convite do Admin" : "Conta criada pelo link do convite do Admin",
  }).catch(() => undefined);
  const accepted = await acceptAdminInvite(token, user.id);
  const fresh = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { id: true, email: true, role: true, accountStatus: true } });
  return { ...accepted, user: fresh };
}

/**
 * Fila de envio: convites pendentes que ainda não saíram por e-mail (lastSentAt vazio),
 * por exemplo criados direto no banco a pedido do dono. Gera um token novo na hora do
 * envio (o banco só guarda o hash) e registra o envio. Chamado pelo cron.
 */
export async function sendPendingAdminInvites(limit = 10) {
  const now = new Date();
  const pending = await prisma.adminInvite.findMany({
    where: { lastSentAt: null, acceptedAt: null, revokedAt: null, expiresAt: { gt: now } },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
  const results: Array<{ id: string; ok: boolean }> = [];
  for (const [i, inv] of pending.entries()) {
    // O Resend aceita poucos envios por segundo: espaça os convites da fila.
    if (i > 0) await new Promise((r) => setTimeout(r, 1500));
    const token = crypto.randomBytes(32).toString("base64url");
    const claimed = await prisma.adminInvite.updateMany({
      where: { id: inv.id, lastSentAt: null },
      data: { tokenHash: hashInviteToken(token), lastSentAt: new Date() },
    });
    if (claimed.count !== 1) continue;
    try {
      await deliver(inv.email, inv.profile, token);
      await writeAuditLog({
        actorId: inv.invitedById,
        action: "CREATE",
        module: "rh",
        resource: "admin_invite",
        resourceId: inv.id,
        observation: `Convite para o Admin enviado pela fila (${inv.profile})`,
      }).catch(() => undefined);
      results.push({ id: inv.id, ok: true });
    } catch {
      await prisma.adminInvite.update({ where: { id: inv.id }, data: { lastSentAt: null } });
      results.push({ id: inv.id, ok: false });
    }
  }
  return results;
}

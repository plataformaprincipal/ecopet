import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import { adminSecurityEnforced, canGrantProfile, safeNextPath, isValidEmail } from "./policy";

describe("Admin só para autorizados: regras", () => {
  test("sempre vale na Vercel, mesmo com a variável de relaxar", () => {
    assert.equal(adminSecurityEnforced({ VERCEL: "1", ADMIN_SECURITY_RELAXED: "1" }), true);
    assert.equal(adminSecurityEnforced({ VERCEL_ENV: "preview", ADMIN_SECURITY_RELAXED: "1" }), true);
    assert.equal(adminSecurityEnforced({}), true);
    assert.equal(adminSecurityEnforced({ ADMIN_SECURITY_RELAXED: "1" }), false, "só o servidor de teste local/CI relaxa");
  });
  test("destino depois do código só aceita caminho interno", () => {
    assert.equal(safeNextPath("/admin/financeiro"), "/admin/financeiro");
    assert.equal(safeNextPath("https://evil.com"), "/admin");
    assert.equal(safeNextPath("//evil.com"), "/admin");
    assert.equal(safeNextPath("/\\evil.com"), "/admin");
    assert.equal(safeNextPath(null), "/admin");
  });
  test("só superadmin concede Superadmin e Admin completo", () => {
    assert.equal(canGrantProfile("SUPER_ADMIN", "SUPER_ADMIN"), true);
    assert.equal(canGrantProfile("ADMIN_FULL", "SUPER_ADMIN"), false);
    assert.equal(canGrantProfile("RH", "ADMIN_FULL"), false);
    assert.equal(canGrantProfile("RH", "FINANCEIRO"), true);
    assert.equal(canGrantProfile(null, "LEITURA"), true);
  });
  test("e-mail", () => {
    assert.equal(isValidEmail("a@b.com"), true);
    assert.equal(isValidEmail("a@b"), false);
  });
});

describe("Admin: token da verificação em duas etapas", () => {
  test("token vale só para o usuário que verificou e só com a assinatura certa", async () => {
    process.env.AUTH_SECRET ??= "test-auth-secret-minimum-32-characters-long!";
    const mfa = await import("./mfa");
    const tok = await mfa.signAdminMfaToken("user-a");
    assert.equal(await mfa.verifyAdminMfaToken(tok, "user-a"), true);
    assert.equal(await mfa.verifyAdminMfaToken(tok, "user-b"), false);
    assert.equal(await mfa.verifyAdminMfaToken(tok.slice(0, -3) + "abc", "user-a"), false);
    assert.equal(await mfa.verifyAdminMfaToken(undefined, "user-a"), false);
    const old = await mfa.signAdminMfaToken("user-a", Date.now() - 13 * 60 * 60 * 1000);
    assert.equal(await mfa.verifyAdminMfaToken(old, "user-a"), false, "vence em 12 horas");
  });
  test("hash do código depende do usuário", async () => {
    const mfa = await import("./mfa");
    assert.notEqual(mfa.hashMfaCode("a", "123456"), mfa.hashMfaCode("b", "123456"));
  });
});

const DB = process.env.AP_AR_DB_TEST === "1";

describe("convites do Admin: no banco", { skip: !DB && "defina AP_AR_DB_TEST=1 com um banco de teste" }, () => {
  let prisma: typeof import("@/lib/prisma").prisma;
  const ids: string[] = [];
  const invites: string[] = [];
  after(async () => {
    await prisma.adminInvite.deleteMany({ where: { id: { in: invites } } });
    await prisma.adminStaffAccess.deleteMany({ where: { userId: { in: ids } } });
    await prisma.auditLog.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
  });

  test("aceitar exige o mesmo e-mail, dá ADMIN + perfil, não aceita duas vezes", async () => {
    ({ prisma } = await import("@/lib/prisma"));
    const inv = await import("./invites");
    const sfx = crypto.randomBytes(4).toString("hex");
    const owner = await prisma.user.create({ data: { email: `own-${sfx}@t.local`, name: "Dono", role: "ADMIN", accountStatus: "ACTIVE" } });
    const guest = await prisma.user.create({ data: { email: `conv-${sfx}@t.local`, name: "Convidado", role: "TUTOR", accountStatus: "ACTIVE" } });
    const other = await prisma.user.create({ data: { email: `out-${sfx}@t.local`, name: "Outro", role: "TUTOR", accountStatus: "ACTIVE" } });
    ids.push(owner.id, guest.id, other.id);
    const token = crypto.randomBytes(32).toString("base64url");
    const row = await prisma.adminInvite.create({
      data: { email: guest.email, profile: "FINANCEIRO", tokenHash: inv.hashInviteToken(token), invitedById: owner.id, expiresAt: new Date(Date.now() + 3600_000) },
    });
    invites.push(row.id);

    assert.equal((await inv.lookupInvite(token))?.status, "PENDING");
    await assert.rejects(inv.acceptAdminInvite(token, other.id), /INVITE_EMAIL_MISMATCH/);
    await assert.rejects(inv.acceptAdminInvite("x".repeat(40), guest.id), /INVITE_NOT_FOUND/);
    assert.deepEqual(await inv.acceptAdminInvite(token, guest.id), { profile: "FINANCEIRO" });
    const u = await prisma.user.findUnique({ where: { id: guest.id } });
    assert.equal(u?.role, "ADMIN");
    const acc = await prisma.adminStaffAccess.findUnique({ where: { userId: guest.id } });
    assert.equal(acc?.profile, "FINANCEIRO");
    assert.equal(acc?.active, true);
    await assert.rejects(inv.acceptAdminInvite(token, guest.id), /INVITE_ACCEPTED/);

    const expiredTok = crypto.randomBytes(32).toString("base64url");
    const exp = await prisma.adminInvite.create({
      data: { email: other.email, profile: "LEITURA", tokenHash: inv.hashInviteToken(expiredTok), invitedById: owner.id, expiresAt: new Date(Date.now() - 1000) },
    });
    invites.push(exp.id);
    await assert.rejects(inv.acceptAdminInvite(expiredTok, other.id), /INVITE_EXPIRED/);
    // Fila: convite criado direto no banco sai pelo cron; sem SMTP no teste, volta para a fila.
    const queued = await prisma.adminInvite.create({
      data: { email: `fila-${sfx}@t.local`, profile: "LEITURA", tokenHash: "placeholder-" + sfx, invitedById: owner.id, expiresAt: new Date(Date.now() + 3600_000) },
    });
    invites.push(queued.id);
    const res = await inv.sendPendingAdminInvites();
    const mine = res.find((r) => r.id === queued.id);
    assert.ok(mine, "convite da fila processado");
    const after = await prisma.adminInvite.findUnique({ where: { id: queued.id } });
    assert.notEqual(after?.tokenHash, "placeholder-" + sfx, "token novo gerado no envio");
    if (!mine!.ok) assert.equal(after?.lastSentAt, null, "falha no envio volta para a fila");
    await inv.revokeAdminInvite(row.id, owner.id).then(
      () => assert.fail("aceito não pode ser revogado"),
      (e) => assert.match(String(e), /INVITE_NOT_PENDING/)
    );
  });
});

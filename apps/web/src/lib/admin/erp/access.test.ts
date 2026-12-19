import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { effectiveFrom, validateOverrides } from "./access";

describe("acesso por pessoa: regras", () => {
  test("sem registro = sem acesso ao Admin (só autorizados)", () => {
    const e = effectiveFrom(null, true);
    assert.equal(e.mode, "NONE");
    assert.equal(e.grants.financeiro.view, false);
  });
  test("servidor de teste relaxado mantém o modo legado", () => {
    const e = effectiveFrom(null, false);
    assert.equal(e.mode, "LEGACY_FULL");
    assert.equal(e.grants.financeiro.approve, true);
  });
  test("perfil Financeiro: aprova no financeiro, não configura TI", () => {
    const e = effectiveFrom({ profile: "FINANCEIRO", overrides: null, active: true });
    assert.equal(e.grants.financeiro.approve, true);
    assert.equal(e.grants.ti.configure, false);
    assert.equal(e.grants.ti.view, true, "matriz padrão dá leitura");
  });
  test("exceção por pessoa sobrepõe o perfil", () => {
    const e = effectiveFrom({ profile: "LEITURA", overrides: { contabil: { export: true }, ti: { view: false } }, active: true });
    assert.equal(e.grants.contabil.export, true);
    assert.equal(e.grants.ti.view, false);
  });
  test("registro inativo bloqueia tudo", () => {
    const e = effectiveFrom({ profile: "ADMIN_FULL", overrides: null, active: false });
    assert.equal(e.mode, "INACTIVE");
    assert.equal(e.grants.dashboard.view, false);
  });
  test("exceções inválidas são recusadas", () => {
    assert.throws(() => validateOverrides({ naoExiste: { view: true } }), /INVALID_OVERRIDES/);
    assert.throws(() => validateOverrides({ ti: { hack: true } }), /INVALID_OVERRIDES/);
    assert.throws(() => validateOverrides({ ti: { view: "sim" } }), /INVALID_OVERRIDES/);
    assert.deepEqual(validateOverrides({ ti: { view: false } }), { ti: { view: false } });
  });
});

const DB = process.env.AP_AR_DB_TEST === "1";

describe("acesso por pessoa: no banco", { skip: !DB && "defina AP_AR_DB_TEST=1 com um banco de teste" }, () => {
  let prisma: typeof import("@/lib/prisma").prisma;
  const ids: string[] = [];
  after(async () => {
    await prisma.adminStaffAccess.deleteMany({ where: { userId: { in: ids } } });
    await prisma.gestorProfile.deleteMany({ where: { userId: { in: ids } } });
    await prisma.auditLog.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
  });

  test("define perfil, recusa alterar o próprio acesso e quem não é ADMIN, audita, remove restrição", async () => {
    ({ prisma } = await import("@/lib/prisma"));
    const acc = await import("./access");
    const mk = (role: string) =>
      prisma.user.create({ data: { email: `rh-${role}-${Date.now()}-${Math.random()}@test.local`, name: `RH ${role}`, role } as never });
    const [owner, staff, tutor] = await Promise.all([mk("ADMIN"), mk("ADMIN"), mk("TUTOR")]);
    ids.push(owner.id, staff.id, tutor.id);

    await assert.rejects(acc.setStaffAccess(owner.id, { profile: "LEITURA", active: true }, owner.id), /CANNOT_CHANGE_OWN_ACCESS/);
    await assert.rejects(acc.setStaffAccess(tutor.id, { profile: "LEITURA", active: true }, owner.id), /NOT_STAFF/);
    await assert.rejects(acc.setStaffAccess(staff.id, { profile: "DONO", active: true }, owner.id), /INVALID_PROFILE/);

    await acc.setStaffAccess(staff.id, { profile: "FINANCEIRO", overrides: { ti: { view: false } }, active: true, notes: "Analista" }, owner.id);
    const eff = await acc.effectiveFor(staff.id);
    assert.equal(eff.mode, "PROFILE");
    assert.equal(eff.grants.financeiro.create, true);
    assert.equal(eff.grants.ti.view, false);
    assert.equal((await acc.effectiveFor(owner.id)).mode, "NONE");

    await acc.updateEmployeeProfile(staff.id, { jobTitle: "Analista financeiro", hierarchyLevel: 2 }, owner.id);
    const list = await acc.listStaff();
    const row = list.find((s) => s.id === staff.id)!;
    assert.equal(row.gestorProfile?.jobTitle, "Analista financeiro");
    assert.equal(row.effective.profile, "FINANCEIRO");

    await acc.clearStaffAccess(staff.id, owner.id);
    assert.equal((await acc.effectiveFor(staff.id)).mode, "NONE");
    const audits = await prisma.auditLog.count({ where: { userId: owner.id, module: "rh" } });
    assert.equal(audits, 3, "atribuir, cargo e remover");
  });
});

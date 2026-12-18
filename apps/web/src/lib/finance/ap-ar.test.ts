import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { ApArError, validateCreate } from "./ap-ar";

/**
 * Validações puras rodam sempre. O fluxo completo (lançar, baixar, estornar, cancelar e auditoria)
 * roda contra um banco real quando AP_AR_DB_TEST=1 e DATABASE_URL apontam para um banco de teste.
 */
describe("ap-ar: validação", () => {
  const base = { kind: "PAYABLE" as const, description: "Servidor", amountCents: 1000, dueDate: new Date() };
  test("aceita lançamento válido", () => assert.doesNotThrow(() => validateCreate(base)));
  for (const [name, patch, code] of [
    ["valor zero", { amountCents: 0 }, "INVALID_AMOUNT"],
    ["valor fracionado", { amountCents: 10.5 }, "INVALID_AMOUNT"],
    ["valor negativo", { amountCents: -5 }, "INVALID_AMOUNT"],
    ["descrição curta", { description: "a" }, "INVALID_DESCRIPTION"],
    ["data inválida", { dueDate: new Date("x") }, "INVALID_DUE_DATE"],
    ["categoria de outro tipo", { category: "COMISSAO" }, "INVALID_CATEGORY"],
  ] as const) {
    test(`recusa ${name}`, () => {
      assert.throws(() => validateCreate({ ...base, ...patch }), (e: unknown) => e instanceof ApArError && e.code === code);
    });
  }
});

const DB = process.env.AP_AR_DB_TEST === "1";

describe("ap-ar: fluxo no banco", { skip: !DB && "defina AP_AR_DB_TEST=1 com um banco de teste" }, () => {
  let prisma: typeof import("@/lib/prisma").prisma;
  let svc: typeof import("./ap-ar");
  let actorId = "";
  const ids: string[] = [];

  before(async () => {
    ({ prisma } = await import("@/lib/prisma"));
    svc = await import("./ap-ar");
    const u = await prisma.user.create({
      data: { email: `apar-${Date.now()}@test.local`, name: "AP/AR test", role: "ADMIN" } as never,
    });
    actorId = u.id;
  });

  after(async () => {
    await prisma.payable.deleteMany({ where: { createdById: actorId, reversalOfId: { not: null } } });
    await prisma.payable.deleteMany({ where: { createdById: actorId } });
    await prisma.receivable.deleteMany({ where: { createdById: actorId } });
    await prisma.costCenter.deleteMany({ where: { createdById: actorId } });
    await prisma.auditLog.deleteMany({ where: { userId: actorId } });
    await prisma.user.delete({ where: { id: actorId } });
    await prisma.$disconnect();
  });

  test("lança, baixa e estorna com lançamento reverso, tudo auditado", async () => {
    const cc = await svc.createCostCenter({ code: `TI${Date.now() % 100000}`, name: "Tecnologia" }, actorId);
    const p = await svc.createApAr(
      { kind: "PAYABLE", description: "Vercel Pro", amountCents: 12345, dueDate: new Date(), category: "INFRAESTRUTURA_TI", costCenterId: cc.id },
      actorId
    );
    ids.push(p.id);
    assert.equal(p.status, "OPEN");
    assert.equal(p.amount, 123.45);

    const paid = await svc.settleApAr("PAYABLE", p.id, { paymentMethod: "Cartão" }, actorId);
    assert.equal(paid?.status, "PAID");
    assert.equal(paid?.settledAmountCents, 12345);
    await assert.rejects(svc.settleApAr("PAYABLE", p.id, { paymentMethod: "Pix" }, actorId), /NOT_OPEN/);
    await assert.rejects(svc.cancelApAr("PAYABLE", p.id, "não pode cancelar baixada", actorId), /ONLY_OPEN/);
    await assert.rejects(svc.reverseApAr("PAYABLE", p.id, "curto", actorId), /REASON_REQUIRED/);

    const rev = await svc.reverseApAr("PAYABLE", p.id, "Cobrança em duplicidade do fornecedor", actorId);
    assert.equal(rev.status, "REVERSAL");
    assert.equal(rev.amountCents, -12345);
    assert.equal(rev.reversalOfId, p.id);
    const orig = await prisma.payable.findUnique({ where: { id: p.id } });
    assert.equal(orig?.status, "REVERSED");
    assert.equal(orig?.amountCents, 12345, "valor original não muda");
    await assert.rejects(svc.reverseApAr("PAYABLE", p.id, "estorno duplicado indevido", actorId), /ONLY_SETTLED/);

    const mine = await prisma.payable.findMany({ where: { createdById: actorId } });
    assert.equal(mine.length, 2);
    const net = mine.reduce((s, r) => s + (r.settledAmountCents ?? 0), 0);
    assert.equal(net, 0, "baixa + estorno somam zero");
    const audits = await prisma.auditLog.count({ where: { userId: actorId, module: "financeiro" } });
    assert.ok(audits >= 4, `auditoria: ${audits}`);
  });

  test("conta a receber em aberto pode ser cancelada com motivo, sem apagar", async () => {
    const r = await svc.createApAr({ kind: "RECEIVABLE", description: "Patrocínio", amountCents: 50000, dueDate: new Date(), category: "PUBLICIDADE" }, actorId);
    const c = await svc.cancelApAr("RECEIVABLE", r.id, "Contrato não assinado pelo cliente", actorId);
    assert.equal(c?.status, "CANCELED");
    assert.ok(await prisma.receivable.findUnique({ where: { id: r.id } }));
    await assert.rejects(svc.settleApAr("RECEIVABLE", r.id, { paymentMethod: "Pix" }, actorId), /NOT_OPEN/);
  });

  test("centro de custo inativo não aceita lançamento e código é único", async () => {
    const code = `MK${Date.now() % 100000}`;
    const cc = await svc.createCostCenter({ code, name: "Marketing" }, actorId);
    await assert.rejects(svc.createCostCenter({ code, name: "Outro" }, actorId), /CODE_EXISTS/);
    await svc.setCostCenterActive(cc.id, false, actorId);
    await assert.rejects(
      svc.createApAr({ kind: "PAYABLE", description: "Anúncio", amountCents: 100, dueDate: new Date(), costCenterId: cc.id }, actorId),
      /INVALID_COST_CENTER/
    );
  });
});

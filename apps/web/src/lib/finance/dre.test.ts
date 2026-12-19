import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { buildDre, parsePeriod, periodOf, sumByCategory, dreToCsv, hashDre, dreTable } from "./dre";
import { buildXlsx } from "@/lib/ai-commerce/workbook";
import { toPdf } from "@/lib/monetization/matrix";

const zero = {
  commission: 0, ownSales: 0, commissionReversals: 0, taxLedger: 0, feesActual: 0, feesEstimated: 0,
  chargebacks: 0, partnerMoney: 0, payables: {}, receivables: {}, aiCostUsd: 0,
};
const r = parsePeriod("2026-11");

describe("dre: cálculo puro", () => {
  test("exporta tabela para XLSX e PDF reais", () => {
    const d = buildDre("2026-11", r, { ...zero, commission: 2000 });
    const tb = dreTable(d, { commission: "Comissões" });
    assert.equal(tb.headers.length, 5);
    assert.equal(tb.rows.find((x) => x[0] === "3.1.01")?.[1], "Comissões");
    assert.equal(tb.rows.find((x) => x[0] === "3.1.01")?.[3], "20.00");
    assert.equal(Buffer.from(buildXlsx([{ name: "DRE", headers: tb.headers, rows: tb.rows }])).subarray(0, 2).toString("latin1"), "PK");
    const pdf = Buffer.from(toPdf({ title: "DRE", subtitle: "x", headers: tb.headers, rows: tb.rows, weights: [2, 8, 3, 3, 2] })).toString("latin1");
    assert.ok(pdf.startsWith("%PDF-") && pdf.includes("Comiss"));
  });

  test("mês em America/Sao_Paulo", () => {
    assert.equal(r.from.toISOString(), "2026-11-01T03:00:00.000Z");
    assert.equal(r.to.toISOString(), "2026-12-01T03:00:00.000Z");
    assert.equal(periodOf(new Date("2026-12-01T02:59:00Z")), "2026-11");
    assert.equal(periodOf(new Date("2026-12-01T03:00:00Z")), "2026-12");
    assert.throws(() => parsePeriod("2026-13"));
  });

  test("resultado = receita − deduções − custos − despesas; parceiro fora do resultado", () => {
    const d = buildDre("2026-11", r, {
      ...zero,
      commission: 2000, ownSales: 1490, commissionReversals: 1000, taxLedger: 100,
      feesEstimated: 500, chargebacks: 200, partnerMoney: 8750,
      payables: { INFRAESTRUTURA_TI: 300, IMPOSTOS: 50, REPASSE_PARCEIRO: 8750, XYZ: 10 },
      receivables: { PUBLICIDADE: 1000 },
    });
    assert.equal(d.totals.grossRevenueCents, 2000 + 1490 + 1000);
    assert.equal(d.totals.deductionsCents, 1000 + 150);
    assert.equal(d.totals.costsCents, 500 + 200);
    assert.equal(d.totals.expensesCents, 310, "categoria desconhecida vai para Outras despesas");
    assert.equal(d.totals.resultCents, 4490 - 1150 - 700 - 310);
    const info = d.lines.filter((l) => l.group === "THIRD_PARTY");
    assert.deepEqual(info.map((l) => l.cents), [8750, 8750]);
    assert.ok(d.lines.find((l) => l.key === "paymentFees")?.estimated);
    assert.ok(d.info.paymentFeesEstimated);
  });

  test("tarifa real substitui a estimada", () => {
    const d = buildDre("2026-11", r, { ...zero, feesActual: 300, feesEstimated: 500 });
    assert.equal(d.lines.find((l) => l.key === "paymentFees")?.cents, 300);
    assert.equal(d.info.paymentFeesEstimated, false);
  });

  test("baixa + estorno somam zero na categoria", () => {
    assert.deepEqual(
      sumByCategory([
        { category: "MARKETING", settledAmountCents: 500, amountCents: 500, amount: 5 },
        { category: "MARKETING", settledAmountCents: -500, amountCents: -500, amount: -5 },
      ]),
      { MARKETING: 0 }
    );
  });

  test("CSV traz aviso de gerencial e hash é estável", () => {
    const d = buildDre("2026-11", r, { ...zero, commission: 2000 });
    assert.match(dreToCsv(d), /nao substitui a escrituracao/);
    assert.equal(hashDre(d), hashDre(buildDre("2026-11", r, { ...zero, commission: 2000 })));
    assert.notEqual(hashDre(d), hashDre(buildDre("2026-11", r, { ...zero, commission: 2001 })));
  });
});

const DB = process.env.AP_AR_DB_TEST === "1";

describe("dre: fechamento no banco", { skip: !DB && "defina AP_AR_DB_TEST=1 com um banco de teste" }, () => {
  let prisma: typeof import("@/lib/prisma").prisma;
  let dre: typeof import("./dre");
  let apar: typeof import("./ap-ar");
  let actorId = "";
  const period = "2026-10";

  before(async () => {
    ({ prisma } = await import("@/lib/prisma"));
    dre = await import("./dre");
    apar = await import("./ap-ar");
    const u = await prisma.user.create({ data: { email: `dre-${Date.now()}@test.local`, name: "DRE test", role: "ADMIN" } as never });
    actorId = u.id;
    await prisma.accountingPeriodClose.deleteMany({ where: { period } });
  });

  after(async () => {
    await prisma.accountingPeriodClose.deleteMany({ where: { closedById: actorId } });
    await prisma.payable.deleteMany({ where: { createdById: actorId } });
    await prisma.auditLog.deleteMany({ where: { userId: actorId } });
    await prisma.user.delete({ where: { id: actorId } });
    await prisma.$disconnect();
  });

  test("fecha mês passado, bloqueia lançamento nele, recusa duplicado, reabre com motivo", async () => {
    await assert.rejects(dre.closePeriod("2999-01", actorId), /PERIOD_NOT_ENDED/);
    const c = await dre.closePeriod(period, actorId, "teste");
    assert.equal(c.status, "CLOSED");
    assert.equal(c.snapshotHash.length, 64);
    await assert.rejects(dre.closePeriod(period, actorId), /ALREADY_CLOSED/);
    await assert.rejects(
      apar.createApAr({ kind: "PAYABLE", description: "Conta de outubro", amountCents: 100, dueDate: new Date("2026-10-15T12:00:00Z") }, actorId),
      /PERIOD_CLOSED/
    );
    const w = await dre.dreWithClosing(period);
    assert.equal(w.driftSinceClose, false);
    await assert.rejects(dre.reopenPeriod(c.id, "curto", actorId), /REASON_REQUIRED/);
    const re = await dre.reopenPeriod(c.id, "Nota fiscal de outubro chegou atrasada", actorId);
    assert.equal(re?.status, "REOPENED");
    const p = await apar.createApAr({ kind: "PAYABLE", description: "Conta de outubro", amountCents: 100, dueDate: new Date("2026-10-15T12:00:00Z") }, actorId);
    assert.equal(p.status, "OPEN");
    const again = await dre.closePeriod(period, actorId);
    assert.notEqual(again.id, c.id, "novo fechamento é outra linha; o antigo fica no histórico");
    const hist = await prisma.accountingPeriodClose.count({ where: { period } });
    assert.equal(hist, 2);
  });
});

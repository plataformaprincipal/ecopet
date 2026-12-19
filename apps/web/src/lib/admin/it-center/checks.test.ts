import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { cronStatus, fromSmoke } from "./checks";

describe("centro de TI: regras", () => {
  const now = Date.parse("2026-12-19T12:00:00Z");
  test("cron sem registro = atenção; com erro = erro; atrasado = atenção; em dia = ok", () => {
    assert.equal(cronStatus(null, null, 8, now), "WARN");
    assert.equal(cronStatus(new Date(now - 3_600_000), "ERROR", 8, now), "ERROR");
    assert.equal(cronStatus(new Date(now - 9 * 3_600_000), "OK", 8, now), "WARN");
    assert.equal(cronStatus(new Date(now - 3_600_000), "OK", 8, now), "OK");
  });
  test("teste existente vira resultado sem expor credencial", () => {
    const ok = fromSmoke({ ok: true, code: "OK", provider: "openai", message: "ok", mode: "live_probe", checkedAt: "" });
    assert.equal(ok.status, "OK");
    assert.equal(ok.summaryKey, "smoke.OK");
    const nc = fromSmoke({ ok: false, code: "NOT_CONFIGURED", provider: "twilio", missingVariables: ["TWILIO_AUTH_TOKEN"], checkedAt: "" });
    assert.equal(nc.status, "NOT_CONFIGURED");
    assert.equal(nc.facts.missing, "TWILIO_AUTH_TOKEN", "mostra o nome da variável, nunca o valor");
    assert.equal(fromSmoke({ ok: false, code: "SMOKE_FAILED", provider: "x", checkedAt: "" }).status, "ERROR");
  });
});

const DB = process.env.AP_AR_DB_TEST === "1";

describe("centro de TI: verificações no banco", { skip: !DB && "defina AP_AR_DB_TEST=1 com um banco de teste" }, () => {
  let prisma: typeof import("@/lib/prisma").prisma;
  let actorId = "";
  after(async () => {
    await prisma.platformIntegrationLog.deleteMany({ where: { integrationName: "it_center" } });
    await prisma.auditLog.deleteMany({ where: { userId: actorId } });
    await prisma.user.delete({ where: { id: actorId } });
    await prisma.$disconnect();
  });

  test("roda banco, webhooks, fila, crons e backups de verdade e grava o histórico", async () => {
    ({ prisma } = await import("@/lib/prisma"));
    const { runItChecks, latestItChecks } = await import("./checks");
    const u = await prisma.user.create({ data: { email: `it-${Date.now()}@test.local`, name: "IT test", role: "ADMIN" } as never });
    actorId = u.id;
    const res = await runItChecks(actorId, ["database", "webhooks", "jobs", "crons", "backups"]);
    const db = res.find((r) => r.id === "database")!;
    assert.ok(["OK", "WARN"].includes(db.status), `${db.status} ${db.detail ?? ""}`);
    assert.equal(db.facts.publicGrants, 0);
    assert.equal(db.facts.failedMigrations, 0);
    assert.ok(Number(db.facts.migrations) > 0);
    assert.ok(res.every((r) => r.status !== "ERROR" || r.id === "crons"), JSON.stringify(res.map((r) => [r.id, r.status, r.detail])));
    const { latest } = await latestItChecks();
    assert.ok(latest.database && latest.jobs && latest.backups);
    const audit = await prisma.auditLog.count({ where: { userId: actorId, module: "ti" } });
    assert.equal(audit, 1);
  });
});

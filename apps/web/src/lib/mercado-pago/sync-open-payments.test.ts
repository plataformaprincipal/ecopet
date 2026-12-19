import assert from "node:assert/strict";
import { test } from "node:test";
import { syncOpenMercadoPagoPayments } from "./sync-open-payments";

const list = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, userId: "u" }));

test("consulta todos os pagamentos em aberto e conta os aprovados", async () => {
  const seen: string[] = [];
  const r = await syncOpenMercadoPagoPayments({
    find: async () => list(12),
    check: async (c) => (seen.push(c.id), c.id === "p3" ? "APPROVED" : "PENDING"),
  });
  assert.deepEqual(r, { checked: 12, approved: 1, failed: 0, skipped: 0 });
  assert.equal(new Set(seen).size, 12);
});

test("falha em um pagamento não impede os outros", async () => {
  const r = await syncOpenMercadoPagoPayments({
    find: async () => list(6),
    check: async (c) => {
      if (c.id === "p0") throw new Error("rede");
      return "APPROVED";
    },
  });
  assert.equal(r.approved, 5);
  assert.equal(r.failed, 1);
});

test("para dentro do tempo do cron e deixa o resto para a próxima execução", async () => {
  let t = 0;
  const r = await syncOpenMercadoPagoPayments({ find: async () => list(50), check: async () => ((t += 10_000), "PENDING"), now: () => t });
  assert.ok(r.skipped > 0);
  assert.equal(r.checked + r.skipped, 50);
});

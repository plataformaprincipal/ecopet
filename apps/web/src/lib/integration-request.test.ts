import assert from "node:assert/strict";
import { test } from "node:test";
import { integrationRequestSchema, integrationTicket } from "./integration-request";

const ok = { area: "AGRO", system: "Sensor X", goal: "Ler a umidade do solo", contact: "83999990000", hasApi: "YES" };

test("pedido completo vira chamado com todos os dados", () => {
  const t = integrationTicket(integrationRequestSchema.parse(ok));
  assert.equal(t.subject, "Pedido de integração (Agro): Sensor X");
  for (const s of ["Tem API: Sim", "83999990000", "Ler a umidade do solo"]) assert.ok(t.description.includes(s));
});

test("recusa área desconhecida, contato curto e pedido vazio", () => {
  for (const bad of [{ area: "X" }, { contact: "1" }, { goal: "oi" }]) assert.equal(integrationRequestSchema.safeParse({ ...ok, ...bad }).success, false);
});

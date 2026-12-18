import { test } from "node:test";
import assert from "node:assert/strict";
import { BR_STATES, allCityPaths, findCity, findState, normalizeCityName, slugifyCity } from "./br-locations";

test("27 unidades federativas, cada uma com a capital na lista de cidades", () => {
  assert.equal(BR_STATES.length, 27);
  for (const s of BR_STATES) assert.ok(s.cities.includes(s.capital), `${s.uf} sem capital`);
});

test("caminhos de cidade são únicos e sem acento", () => {
  const paths = allCityPaths();
  assert.equal(new Set(paths).size, paths.length);
  for (const p of paths) assert.match(p, /^\/cidades\/[a-z]{2}\/[a-z0-9-]+$/);
});

test("slug e busca de cidade", () => {
  assert.equal(slugifyCity("João Pessoa"), "joao-pessoa");
  assert.equal(slugifyCity("Ceará-Mirim"), "ceara-mirim");
  assert.equal(findCity("pb", "joao-pessoa")?.city, "João Pessoa");
  assert.equal(findCity("PB", "campina-grande")?.state.name, "Paraíba");
  assert.equal(findCity("pb", "nao-existe"), null);
  assert.equal(findState("xx"), null);
  assert.equal(normalizeCityName(" São Luís "), "sao luis");
});

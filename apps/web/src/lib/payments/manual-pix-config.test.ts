import assert from "node:assert/strict";
import { test } from "node:test";
import { guessKeyType, manualPixConfig, manualPixTxid } from "./manual-pix-config";

test("Pix direto só liga com chave e titular", () => {
  assert.equal(manualPixConfig({}).enabled, false);
  assert.equal(manualPixConfig({ PIX_MANUAL_KEY: "62898191000108" }).enabled, false);
  const on = manualPixConfig({ PIX_MANUAL_KEY: "62898191000108", PIX_MANUAL_HOLDER: "Cafe Platine LTDA" });
  assert.equal(on.enabled, true);
  assert.equal(on.keyType, "CNPJ");
  assert.equal(
    manualPixConfig({ PIX_MANUAL_KEY: "62898191000108", PIX_MANUAL_HOLDER: "X", PIX_MANUAL_ENABLED: "false" }).enabled,
    false
  );
});

test("tipo de chave e txid", () => {
  assert.equal(guessKeyType("a@b.com"), "E-mail");
  assert.equal(guessKeyType("123.456.789-01"), "CPF");
  assert.equal(guessKeyType("+5583999999999"), "Telefone");
  const txid = manualPixTxid(1042, "cmabcdefghijklmnop");
  assert.ok(/^[A-Za-z0-9]{1,25}$/.test(txid));
  assert.ok(txid.startsWith("ECP1042"));
});

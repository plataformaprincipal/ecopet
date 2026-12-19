import assert from "node:assert/strict";
import { test } from "node:test";
import { buildPixBrCode, crc16, sanitizePixText } from "./pix-brcode";

test("crc16 confere com o vetor de referência CCITT-FALSE", () => {
  assert.equal(crc16("123456789"), "29B1");
});

test("BR Code tem os campos obrigatórios, valor e CRC válido", () => {
  const code = buildPixBrCode({
    key: "pix@eccopet.com",
    merchantName: "EccoPet Serviços",
    merchantCity: "João Pessoa",
    amount: 39.9,
    txid: "ECP-abc123",
  });
  assert.ok(code.startsWith("000201"));
  assert.ok(code.includes("0014br.gov.bcb.pix0115pix@eccopet.com"));
  assert.ok(code.includes("540539.90"));
  assert.ok(code.includes("5916ECCOPET SERVICOS"));
  assert.ok(code.includes("6011JOAO PESSOA"));
  assert.ok(code.includes("62130509ECPabc123"));
  const body = code.slice(0, -4);
  assert.ok(body.endsWith("6304"));
  assert.equal(code.slice(-4), crc16(body));
});

test("recusa chave vazia e valor zero", () => {
  assert.throws(() => buildPixBrCode({ key: "", merchantName: "A", merchantCity: "B", amount: 1, txid: "x" }));
  assert.throws(() => buildPixBrCode({ key: "k", merchantName: "A", merchantCity: "B", amount: 0, txid: "x" }));
});

test("sanitizePixText remove acentos e limita tamanho", () => {
  assert.equal(sanitizePixText("Ação & Cia", 25), "ACAO  CIA");
  assert.equal(sanitizePixText("abcdefghij", 5), "ABCDE");
});

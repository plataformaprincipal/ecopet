import assert from "node:assert/strict";
import test from "node:test";
import { detectMessageLocale, replyLocale } from "./reply-locale";

test("a resposta segue o idioma da mensagem, qualquer que seja o do site", () => {
  for (const ui of ["pt-BR", "en", "es", null]) {
    assert.equal(replyLocale("Crie uma tabela de gastos mensais", ui), "pt-BR");
    assert.equal(replyLocale("Monte um plano de ração para o Thor", ui), "pt-BR");
    assert.equal(replyLocale("Create a weekly meal plan", ui), "en-US");
    assert.equal(replyLocale("Show my orders please", ui), "en-US");
    assert.equal(replyLocale("Haz un resumen de mis pedidos", ui), "es-ES");
    assert.equal(replyLocale("¿Cuánto cuesta el plan?", ui), "es-ES");
  }
});

test("sem sinal de idioma vale o do site; sem site, português", () => {
  assert.equal(detectMessageLocale("Golden Retriever 12"), null);
  assert.equal(replyLocale("Golden Retriever 12", "en"), "en-US");
  assert.equal(replyLocale("👍", "es"), "es-ES");
  assert.equal(replyLocale("12", null), "pt-BR");
});

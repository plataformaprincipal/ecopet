import assert from "node:assert/strict";
import { test } from "node:test";

import {
  EMERGENCY_PATH,
  assessGuestHealth,
  detectMessageLocale,
  guestEmergencyReply,
  guestHealthFallbackReply,
  resolveReplyLocale,
} from "./public-guest-health";
import { classifyGuestIntent } from "./public-guest-intent";

test("sintoma comum do próprio pet é pergunta de saúde, não dado privado", () => {
  for (const msg of [
    "meu cachorro está vomitando",
    "minha gata não quer comer desde ontem",
    "meu cachorro está mancando",
    "meu gato está com diarreia",
    "my dog is vomiting",
    "mi perro tiene diarrea",
  ]) {
    assert.equal(assessGuestHealth(msg).kind, "symptom", msg);
  }
});

test("sinais de alerta viram emergência", () => {
  for (const msg of [
    "meu cachorro está convulsionando",
    "minha gata não consegue respirar",
    "meu cachorro comeu chocolate",
    "meu gato não consegue fazer xixi",
    "meu cachorro foi atropelado",
    "meu cachorro está vomitando com sangue",
    "my dog is having a seizure",
    "mi perro no puede respirar",
  ]) {
    assert.equal(assessGuestHealth(msg).kind, "emergency", msg);
  }
});

test("perguntas de conta continuam pedindo login", () => {
  assert.equal(assessGuestHealth("quais são meus pedidos?").kind, "none");
  assert.equal(classifyGuestIntent("quais são meus pedidos?").kind, "private");
  assert.equal(assessGuestHealth("quando vence a vacina do meu cachorro?").kind, "none");
  assert.equal(assessGuestHealth("exame de sangue para cachorro, quanto custa?").kind, "none");
});

test("idioma da resposta segue a mensagem, com PT-BR por padrão", () => {
  assert.equal(detectMessageLocale("meu cachorro está vomitando"), "pt-BR");
  assert.equal(detectMessageLocale("my dog is vomiting"), "en-US");
  assert.equal(detectMessageLocale("¿mi perro tiene diarrea, qué hago?"), "es-ES");
  assert.equal(resolveReplyLocale("meu cachorro está vomitando", "en-US"), "pt-BR");
  assert.equal(resolveReplyLocale("ração", "en-US"), "pt-BR");
  assert.equal(resolveReplyLocale("???", "en-US"), "pt-BR");
});

test("respostas de saúde sempre levam à Emergência", () => {
  assert.ok(guestEmergencyReply("pt-BR").includes(EMERGENCY_PATH));
  assert.ok(guestEmergencyReply("pt-BR").includes("veterinário"));
  assert.ok(guestHealthFallbackReply("pt-BR").includes(EMERGENCY_PATH));
  assert.ok(guestHealthFallbackReply("en-US").includes(EMERGENCY_PATH));
});

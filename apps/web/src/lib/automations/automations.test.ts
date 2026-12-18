import { test } from "node:test";
import assert from "node:assert/strict";
import { cartAbandonWindow, vaccineDueWindow } from "./windows";
import { renderReminderEmail, reminderInAppCopy } from "../email/templates/reminders";

const now = new Date("2026-12-17T12:00:00Z");

test("vacina: janela de 7 dias a partir de agora", () => {
  const w = vaccineDueWindow(now);
  assert.equal(w.from.toISOString(), "2026-12-17T12:00:00.000Z");
  assert.equal(w.to.toISOString(), "2026-12-24T12:00:00.000Z");
});

test("carrinho: parado entre 24 h e 7 dias", () => {
  const w = cartAbandonWindow(now);
  assert.equal(w.from.toISOString(), "2026-12-10T12:00:00.000Z");
  assert.equal(w.to.toISOString(), "2026-12-16T12:00:00.000Z");
});

test("e-mail de vacina em pt-BR, en e es", () => {
  const base = {
    kind: "VACCINE_DUE" as const,
    appUrl: "https://www.eccopet.com",
    name: "Ana",
    petName: "Thor",
    vaccineName: "V10",
    dueDate: new Date("2026-12-20T15:00:00Z"),
    actionUrl: "https://www.eccopet.com/veterinarios",
  };
  assert.match(renderReminderEmail(base).subject, /V10 de Thor vence em 20\/12\/2026/);
  assert.match(renderReminderEmail({ ...base, locale: "en" }).subject, /Thor's V10 vaccine is due/);
  assert.match(renderReminderEmail({ ...base, locale: "es" }).subject, /vence el 20\/12\/2026/);
  assert.match(renderReminderEmail(base).html, /veterinarios/);
});

test("carrinho: texto no app e e-mail escapam HTML", () => {
  const p = {
    kind: "CART_ABANDONED" as const,
    appUrl: "https://www.eccopet.com",
    name: "<b>x</b>",
    itemCount: 3,
    actionUrl: "https://www.eccopet.com/carrinho",
  };
  assert.equal(reminderInAppCopy(p).title, "Seu carrinho está esperando");
  const html = renderReminderEmail(p).html;
  assert.doesNotMatch(html, /<b>x<\/b>/);
  assert.match(html, /3 item/);
});

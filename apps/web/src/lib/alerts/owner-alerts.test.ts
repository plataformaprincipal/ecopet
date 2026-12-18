import assert from "node:assert/strict";
import { test } from "node:test";

import { formatOwnerAlertText, ownerAlertEmails, telegramAlertConfig } from "./owner-alerts";
import { formatStuckPaymentLines } from "./stuck-payments";

test("lê vários e-mails do dono e ignora inválidos", () => {
  assert.deepEqual(ownerAlertEmails({ OWNER_ALERT_EMAIL: "a@x.com, b@y.com.br;lixo" }), [
    "a@x.com",
    "b@y.com.br",
  ]);
  assert.deepEqual(ownerAlertEmails({}), []);
});

test("Telegram só liga com token e chat", () => {
  assert.equal(telegramAlertConfig({ TELEGRAM_BOT_TOKEN: "t" }), null);
  assert.deepEqual(
    telegramAlertConfig({ TELEGRAM_BOT_TOKEN: "t", TELEGRAM_ALERT_CHAT_ID: "1" }),
    { token: "t", chatId: "1" }
  );
});

test("texto do alerta traz severidade e link", () => {
  const text = formatOwnerAlertText(
    { severity: "P0", title: "Webhook falhou", message: "x", dedupeKey: "k", actionPath: "/admin" },
    "https://eccopet.com/"
  );
  assert.ok(text.startsWith("🚨 [P0] Webhook falhou"));
  assert.ok(text.includes("https://eccopet.com/admin"));
});

test("linhas de pagamento travado", () => {
  const lines = formatStuckPaymentLines({
    processing: [{ paymentId: "p1", orderNumber: 10, amount: 49.9, minutes: 45 }],
    approvedNotPaid: [{ paymentId: "p2", orderNumber: 11, amount: 9.9, orderStatus: "PENDING" }],
  });
  assert.equal(lines.length, 2);
  assert.ok(lines[0].includes("#11") && lines[0].includes("PENDING"));
  assert.ok(lines[1].includes("45 min"));
});

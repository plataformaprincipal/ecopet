import assert from "node:assert/strict";
import { test } from "node:test";

import {
  isFinancialOrderEmail,
  orderEmailKindForStatus,
  orderStatusLabelPt,
  renderOrderStatusEmail,
} from "./order-status";

const base = { appUrl: "https://eccopet.com", name: "Ana", orderNumber: 42, orderUrl: "https://eccopet.com/p/42" };

test("todo status relevante do pedido gera e-mail", () => {
  for (const s of ["PAID", "CONFIRMED", "PREPARING", "READY_FOR_PICKUP", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "COMPLETED", "CANCELLED", "REFUNDED", "PARTIALLY_REFUNDED"]) {
    assert.notEqual(orderEmailKindForStatus(s), null, s);
  }
  assert.equal(orderEmailKindForStatus("PENDING"), null);
});

test("pagamento confirmado mostra o total", () => {
  const e = renderOrderStatusEmail({ ...base, kind: "PAYMENT_APPROVED", total: 129.9 });
  assert.match(e.subject, /Pagamento confirmado — pedido #42/);
  assert.ok(e.text.includes("R$"));
  assert.ok(e.html.includes("Total pago"));
});

test("reembolso explica valor, prazo e links das políticas", () => {
  const e = renderOrderStatusEmail({ ...base, kind: "REFUNDED", refundAmount: 50 });
  assert.match(e.subject, /Reembolso do pedido #42/);
  assert.ok(e.text.includes("Pix"));
  assert.ok(e.text.includes("/legal/cliente/reembolso"));
});

test("cancelamento diz se houve cobrança", () => {
  assert.ok(renderOrderStatusEmail({ ...base, kind: "CANCELLED", wasPaid: false }).text.includes("Nenhum valor foi cobrado"));
  assert.ok(renderOrderStatusEmail({ ...base, kind: "CANCELLED", wasPaid: true, total: 10 }).text.includes("vamos devolver"));
});

test("envio inclui rastreio e escapa HTML", () => {
  const e = renderOrderStatusEmail({ ...base, name: "<b>x</b>", kind: "SHIPPED", trackingCode: "BR123" });
  assert.ok(e.html.includes("BR123"));
  assert.ok(!e.html.includes("<b>x</b>"));
});

test("financeiros ignoram opt-out e rótulos são em PT-BR", () => {
  assert.equal(isFinancialOrderEmail("REFUNDED"), true);
  assert.equal(isFinancialOrderEmail("SHIPPED"), false);
  assert.equal(orderStatusLabelPt("PREPARING"), "em preparação");
});

const localeBase = {
    appUrl: "https://eccopet.com",
    name: "Ana",
    orderNumber: 42,
    orderUrl: "https://eccopet.com/dashboard/client/orders/o1",
    total: 100,
  } as const;

test("e-mail usa o idioma do cliente: uses the customer's language for subject, greeting and labels", () => {
    const en = renderOrderStatusEmail({ ...localeBase, kind: "PAYMENT_APPROVED", locale: "en" });
    assert.match(en.subject, /Payment confirmed for order #42/);
    assert.match(en.text, /Hi Ana,/);
    assert.match(en.html, /Total paid/);

    const es = renderOrderStatusEmail({ ...localeBase, kind: "REFUNDED", locale: "es", refundAmount: 50 });
    assert.match(es.subject, /Reembolso del pedido #42 procesado/);
    assert.match(es.text, /¡Hola, Ana!/);
    assert.match(es.html, /Importe reembolsado/);
  });

test("e-mail mantém PT-BR por padrão: keeps Portuguese as the default", () => {
    const pt = renderOrderStatusEmail({ ...localeBase, kind: "SHIPPED", trackingCode: "BR123" });
    assert.match(pt.subject, /Pedido #42 enviado/);
    assert.match(pt.text, /Rastreio: BR123/);
  });

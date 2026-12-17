import { test } from "node:test";
import assert from "node:assert/strict";
import { freeUsesRemaining, monthStartSaoPaulo, nextMonthStartSaoPaulo } from "./plan-window";
import { AI_COMMERCE_SKU_LIST, AI_PLAN_SKU, isAiCommerceSku, isAiToolSku } from "./flags";
import { AI_PLAN_PRODUCT, getProductDefBySku } from "./catalog";
import { getCatalogBySku } from "../pricing/catalog";

test("mês começa à meia-noite de Brasília", () => {
  assert.equal(monthStartSaoPaulo(new Date("2026-12-17T12:00:00Z")).toISOString(), "2026-12-01T03:00:00.000Z");
  // 1º de janeiro, 01:00 em Brasília = 04:00 UTC: já é janeiro
  assert.equal(monthStartSaoPaulo(new Date("2027-01-01T04:00:00Z")).toISOString(), "2027-01-01T03:00:00.000Z");
  // 31/12 às 23:30 em Brasília = 02:30 UTC de 1º/jan: ainda é dezembro
  assert.equal(monthStartSaoPaulo(new Date("2027-01-01T02:30:00Z")).toISOString(), "2026-12-01T03:00:00.000Z");
  assert.equal(nextMonthStartSaoPaulo(new Date("2026-12-17T12:00:00Z")).toISOString(), "2027-01-01T03:00:00.000Z");
});

test("usos grátis restantes nunca ficam negativos", () => {
  assert.equal(freeUsesRemaining(0, 3), 3);
  assert.equal(freeUsesRemaining(3, 3), 0);
  assert.equal(freeUsesRemaining(5, 3), 0);
});

test("plano é vendável mas não vira a 14ª ferramenta", () => {
  assert.equal(AI_COMMERCE_SKU_LIST.length, 13);
  assert.equal(isAiCommerceSku(AI_PLAN_SKU), true);
  assert.equal(isAiToolSku(AI_PLAN_SKU), false);
  assert.equal(getProductDefBySku(AI_PLAN_SKU), AI_PLAN_PRODUCT);
  assert.equal(AI_PLAN_PRODUCT.billingType, "SUBSCRIPTION");
  assert.equal(getCatalogBySku(AI_PLAN_SKU)?.amountCents, 2990);
});

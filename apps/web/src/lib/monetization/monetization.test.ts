import test from "node:test";
import assert from "node:assert/strict";
import { allSkuProfiles, skuProfile } from "./classify";
import { COMMERCIAL_TABLE } from "./commercial-table";
import { checkTransition, isSellableLifecycle, stateAfterTest } from "./lifecycle";
import { toCsv, toPdf } from "./matrix";
import { OFFICIAL_CATALOG } from "@/lib/pricing/catalog";
import { POLICY_2026_12_RULES } from "@/lib/pricing/official-rules";
import { quotePricing } from "@/lib/pricing/engine";
import { officialActiveVersion } from "@/lib/pricing/catalog";

test("tabela comercial: 195 ofertas, 17 famílias, ids únicos", () => {
  assert.equal(COMMERCIAL_TABLE.length, 195);
  assert.equal(new Set(COMMERCIAL_TABLE.map((o) => o.family)).size, 17);
  assert.equal(new Set(COMMERCIAL_TABLE.map((o) => o.id)).size, 195);
});

test("todo SKU legado referenciado pela tabela existe no catálogo oficial", () => {
  const legacy = new Set(OFFICIAL_CATALOG.map((i) => i.sku));
  for (const o of COMMERCIAL_TABLE) for (const s of o.legacy) assert.ok(legacy.has(s), `${o.id} → ${s}`);
});

test("registro único cobre tabela + catálogo oficial sem duplicar", () => {
  const all = allSkuProfiles();
  assert.equal(all.length, 195 + OFFICIAL_CATALOG.length);
  assert.equal(new Set(all.map((p) => p.sku)).size, all.length);
  for (const p of all) {
    assert.ok(p.executor, p.sku);
    assert.ok(p.deliverables.length > 0 || p.defaultLifecycle === "DRAFT", `${p.sku} sem entregável`);
  }
});

test("nada é ACTIVE por padrão, exceto o que já vendia (herdado)", () => {
  for (const p of allSkuProfiles()) {
    if (p.defaultLifecycle === "ACTIVE") assert.ok(p.grandfathered, p.sku);
  }
  // substituído por SUB-02 da tabela: não se vende em dobro
  assert.equal(skuProfile("ONE-001")?.defaultLifecycle, "DISCONTINUED");
  assert.equal(skuProfile("SUB-02")?.defaultLifecycle, "READY_FOR_TEST");
  assert.equal(skuProfile("MPT-03")?.defaultLifecycle, "IN_DEVELOPMENT");
  assert.equal(skuProfile("AI_ECCOVACCINE")?.defaultLifecycle, "ACTIVE");
  assert.equal(skuProfile("PRT-004")?.defaultLifecycle, "CONTRACT_REQUIRED");
  // capability sem protocolo próprio entregaria produto errado
  assert.equal(skuProfile("AI-P01")?.defaultLifecycle, "IN_DEVELOPMENT");
  assert.equal(skuProfile("AI-T10")?.defaultLifecycle, "READY_FOR_TEST");
});

test("comissões da política: 12% marketplace, 8% emergência, 25% Care", () => {
  assert.equal(skuProfile("MKP-01")?.policyCommissionBps, 1200);
  assert.equal(skuProfile("SRV-015")?.policyCommissionBps, 1200); // não descrito na tabela segue 12%
  assert.equal(skuProfile("EMG-02")?.policyCommissionBps, 800);
  assert.equal(skuProfile("CAR-01")?.policyCommissionBps, 2500);
});

test("lifecycle: ativar exige homologação, teste recente, ator e motivo", () => {
  const base = { actorId: "admin", reason: "ok", lastTestResult: "PASSED" as const, lastTestAt: new Date(), homologatedAt: new Date(), grandfathered: false };
  assert.deepEqual(checkTransition("PENDING_ADMIN_APPROVAL", "ACTIVE", base), { ok: true });
  assert.equal((checkTransition("PENDING_ADMIN_APPROVAL", "ACTIVE", { ...base, homologatedAt: null }) as { code: string }).code, "NOT_HOMOLOGATED");
  const old = new Date(Date.now() - 31 * 86_400_000);
  assert.equal((checkTransition("PENDING_ADMIN_APPROVAL", "ACTIVE", { ...base, lastTestAt: old }) as { code: string }).code, "TEST_EVIDENCE_STALE");
  assert.equal((checkTransition("READY_FOR_TEST", "ACTIVE", base) as { code: string }).code, "TRANSITION_NOT_ALLOWED");
  assert.equal((checkTransition("READY_FOR_TEST", "HOMOLOGATED", base) as { code: string }).code, "TRANSITION_NOT_ALLOWED");
  assert.equal((checkTransition("HOMOLOGATED", "PENDING_ADMIN_APPROVAL", { ...base, actorId: null }) as { code: string }).code, "ACTOR_REQUIRED");
  assert.equal((checkTransition("ACTIVE", "SUSPENDED", { ...base, reason: "" }) as { code: string }).code, "REASON_REQUIRED");
  assert.equal(isSellableLifecycle("HOMOLOGATED"), false);
  assert.equal(isSellableLifecycle("ACTIVE"), true);
});

test("Test Lab: só PASSED homologa; parcial não reprova", () => {
  assert.equal(stateAfterTest("READY_FOR_TEST", "PASSED"), "HOMOLOGATED");
  assert.equal(stateAfterTest("READY_FOR_TEST", "PARTIAL"), "READY_FOR_TEST");
  assert.equal(stateAfterTest("READY_FOR_TEST", "FAILED"), "TEST_FAILED");
  assert.equal(stateAfterTest("ACTIVE", "FAILED"), "ACTIVE");
  assert.equal(stateAfterTest("CONTRACT_REQUIRED", "PASSED"), "CONTRACT_REQUIRED");
});

test("exportação: CSV com BOM e PDF válido", () => {
  const csv = toCsv(["a", "b"], [["x,1", 'y"z']]);
  assert.ok(csv.startsWith("\uFEFFa,b"));
  assert.ok(csv.includes('"x,1","y""z"'));
  const pdf = Buffer.from(toPdf({ title: "Matriz", subtitle: "teste", headers: Array(15).fill("Col"), rows: [Array(15).fill("Ração ç")] })).toString("latin1");
  assert.ok(pdf.startsWith("%PDF-1.4"));
  assert.ok(pdf.trimEnd().endsWith("%%EOF"));
  const xref = Number(pdf.match(/startxref\n(\d+)/)![1]);
  assert.equal(pdf.slice(xref, xref + 4), "xref");
});

test("regras 12%: produto sem taxa fixa, serviço sem taxa de agendamento, emergência 8%", () => {
  const version = { ...officialActiveVersion(), version: "TEST-POLICY", rules: POLICY_2026_12_RULES };
  const prod = quotePricing({ kind: "PRODUCT", sku: "MKT-001", baseAmountCents: 10000, quantity: 1, version });
  assert.equal(prod.eccopetCommissionCents, 1200);
  assert.equal(prod.fixedFeeCents, 0);
  const emergency = OFFICIAL_CATALOG.find((i) => i.sku === "SAU-005")!;
  const em = quotePricing({ kind: "HEALTH", sku: "SAU-005", baseAmountCents: 10000, quantity: 1, version, catalogItem: { ...emergency, commercialAvailability: "PURCHASABLE" } });
  assert.equal(em.eccopetCommissionCents, 800);
});

test("IA × tabela: 13 ferramentas e o Plano cruzados com a oferta certa", async () => {
  const { allAiPriceCrossRefs } = await import("./ai-pricing");
  const rows = allAiPriceCrossRefs();
  assert.equal(rows.length, 14);
  const by = Object.fromEntries(rows.map((r) => [r.sku, r]));
  assert.equal(by.AI_ECCOPET_PLAN.offerId, "SUB-12");
  assert.equal(by.AI_ECCOPET_PLAN.tablePriceCents, 3990);
  assert.deepEqual(by.AI_ECCOPET_PLAN.tableTerms, { billingType: "SUBSCRIPTION", usageLimit: 30 });
  assert.equal(by.AI_ECCOVET.offerId, "DRE-01");
  assert.deepEqual(by.AI_ECCOVET.tableTerms, { billingType: "ONE_TIME", usageLimit: 1 });
  assert.equal(by.AI_PET_HEALTH_PROFILE.tableTerms?.billingType, "ACTIVATION");
  assert.equal(by.AI_ECCOMED.status, "NO_TABLE_OFFER");
  for (const r of rows.filter((x) => x.status === "TABLE_MATCH")) {
    assert.ok((r.tableGrossMarginCents ?? -1) > 0, `${r.sku} sem margem positiva no preço da tabela`);
  }
});

test("condições congeladas no pedido: válidas passam, inválidas caem no catálogo", async () => {
  const { purchasedTermsFromMetadata } = await import("@/lib/ai-commerce/purchased-terms");
  assert.deepEqual(purchasedTermsFromMetadata({ terms: { billingType: "ONE_TIME", usageLimit: 1 } }), { billingType: "ONE_TIME", usageLimit: 1 });
  assert.equal(purchasedTermsFromMetadata({ capabilityId: "x" }), null);
  assert.equal(purchasedTermsFromMetadata({ terms: { billingType: "FREE", usageLimit: 3 } }), null);
  assert.equal(purchasedTermsFromMetadata({ terms: { billingType: "SUBSCRIPTION", usageLimit: 0 } }), null);
  assert.equal(purchasedTermsFromMetadata(null), null);
});

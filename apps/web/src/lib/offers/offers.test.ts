import test from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { COMMERCIAL_TABLE } from "@/lib/monetization/commercial-table";
import { skuProfile } from "@/lib/monetization/classify";
import { buildStructuredPdf } from "@/lib/ai-commerce/pdf";
import { buildXlsx, columnName } from "@/lib/ai-commerce/workbook";
import { inflateRawSync } from "node:zlib";
import { energy, feasibility } from "./calc";
import { chartNumbersNotInInput, emptyDoc, sanitizeDoc } from "./doc";
import { PLANS, coveredByPlan, planBenefits, planWindow } from "./plans";
import { renderPdf, renderXlsx } from "./render";
import { NOT_BUILT, isPartnerOffer, offerSpec, parseOfferInput, safeLink } from "./specs";

test("toda oferta paga da tabela tem executor, parceiro ou motivo registrado", () => {
  const orphan = COMMERCIAL_TABLE.filter((o) => {
    if (offerSpec(o.id) || isPartnerOffer(o.id) || NOT_BUILT[o.id] || o.cycle === "free" || o.family === "MKP" || o.family === "CRD") return false;
    return !skuProfile(o.id)?.executorRef;
  });
  assert.deepEqual(orphan.map((o) => o.id), []);
});

test("todo plano pago tem benefícios, e a franquia nunca cobre algo acima do teto", () => {
  for (const o of COMMERCIAL_TABLE.filter((x) => x.family === "SUB" && x.cycle === "month")) assert.ok(planBenefits(o.id), o.id);
  for (const p of PLANS) for (const o of COMMERCIAL_TABLE) if (coveredByPlan(p, o.id) === "docs") assert.ok(o.priceCents! <= p.docMaxCents, `${p.sku} ${o.id}`);
  assert.equal(coveredByPlan(planBenefits("SUB-02")!, "SUB-05"), null);
});

test("janela do plano conta do início da assinatura", () => {
  const start = new Date("2026-01-31T12:00:00Z");
  assert.equal(planWindow(start, start).index, 0);
  assert.equal(planWindow(start, new Date("2026-03-05T12:00:00Z")).index, 1);
});

test("formulário: obrigatórios, limites e links perigosos", () => {
  const ads = offerSpec("ADS-01")!;
  assert.equal(parseOfferInput(ads, {}).errors.length, 2);
  assert.deepEqual(parseOfferInput(ads, { title: "a", linkUrl: "javascript:alert(1)" }).errors, [{ field: "linkUrl", code: "INVALID" }]);
  for (const bad of ["//evil.com", "/\\evil.com", "http://a.com", "data:text/html,x", "https://u:p@a.com"]) assert.equal(safeLink(bad), null, bad);
  assert.equal(safeLink("/marketplace"), "/marketplace");
  assert.equal("extra" in parseOfferInput(ads, { title: "a", linkUrl: "/x", extra: "1" }).value, false);
});

test("cálculos conferidos à mão", () => {
  assert.deepEqual(energy({ species: "DOG", weightKg: 10, lifeStage: "neutered_adult" }), { rer: 393.6, factor: 1.6, mer: 629.8, gramsPerDay: null });
  assert.equal(energy({ species: "BIRD", weightKg: 1, lifeStage: "neutered_adult" }), null);
  const f = feasibility({ investment: 50000, fixedCosts: 8000, avgTicket: 80, variableCostPct: 45, salesPerMonth: 300 });
  assert.equal(f.breakEvenSales, 182);
  assert.equal(f.scenarios[2]!.result, 5200);
});

test("gráfico com número que o cliente não informou é detectado", () => {
  const doc = { ...emptyDoc("t", "s"), charts: [{ title: "x", kind: "bar" as const, unit: "", labels: ["a", "b"], series: [{ name: "s", values: [12.4, 99] }] }] };
  assert.deepEqual(chartNumbersNotInInput(doc, "março 12,4"), [99]);
  assert.equal(sanitizeDoc({ ...doc, sources: [{ title: "x", url: "javascript:1", consultedAt: "" }] }).sources.length, 0);
});

test("PDF novo abre, mantém acentos e aguenta emoji e tabela longa", async () => {
  const doc = { ...emptyDoc("Ração 😀 — análise", "Três refeições"), tables: [{ title: "T", columns: ["Endereço"], rows: Array.from({ length: 120 }, (_, i) => [`Linha ${i} ${"x".repeat(200)}`]) }] };
  const bytes = await renderPdf(doc, { reference: "r", createdAt: new Date(), disclaimer: "d" });
  assert.ok((await PDFDocument.load(bytes)).getPageCount() > 3);
  assert.ok(renderXlsx(doc).length > 500);
});

test("PDF das ferramentas de IA: entrelinha definida, acentos e arquivo válido", async () => {
  const bytes = buildStructuredPdf({ title: "Nutrição", productName: "P", petName: "Ção", ownerName: "V", executionId: "1", createdAt: new Date(), sections: [{ heading: "A", body: ["1", "2"] }], limitations: [] });
  const raw = Buffer.from(bytes).toString("latin1");
  assert.match(raw, /14 TL/);
  assert.match(raw, /Nutrição/);
  assert.equal((await PDFDocument.load(bytes)).getPageCount(), 1);
});

test("planilha: ZIP com DEFLATE puro (abre no Excel), colunas após Z e fórmula", () => {
  const b = Buffer.from(buildXlsx([{ name: "A/B", headers: ["h"], rows: [[{ formula: "1+1", value: 2 }]] }]));
  const start = 30 + b.readUInt16LE(26);
  const xml = inflateRawSync(b.subarray(start, start + b.readUInt32LE(18))).toString();
  assert.match(xml, /<Types/);
  assert.deepEqual([columnName(0), columnName(25), columnName(26), columnName(52)], ["A", "Z", "AA", "BA"]);
});

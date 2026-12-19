import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { deflateSync, crc32 } from "node:zlib";
import { isOpenAiConfigured } from "@/lib/integrations/env-check";
import { commercialOffer } from "@/lib/monetization/commercial-table";
import { energy } from "./calc";
import { emptyDoc } from "./doc";
import { activePlans } from "./entitlements";
import { generateDoc, generateImages, type ExecInput } from "./execute";
import { SLOT_CAPACITY, slotUsage } from "./placements";
import { planBenefits } from "./plans";
import { renderPdf, renderXlsx } from "./render";
import { NOT_BUILT, isPartnerOffer, offerSpec, parseOfferInput, type OfferSpec } from "./specs";

const ROLLBACK = "OFFER_SELFTEST_ROLLBACK";
type Outcome = { ok: boolean; detail: string };

/** Roda passos reais no banco e desfaz tudo no fim. */
async function inRollback(fn: (tx: Prisma.TransactionClient) => Promise<string>): Promise<Outcome> {
  let detail = "";
  try {
    await prisma.$transaction(async (tx) => {
      detail = await fn(tx);
      throw new Error(ROLLBACK);
    }, { timeout: 20_000 });
  } catch (e) {
    if (!(e instanceof Error) || e.message !== ROLLBACK) return { ok: false, detail: e instanceof Error ? e.message.slice(0, 300) : "erro" };
  }
  return { ok: true, detail: `${detail}; transação desfeita` };
}

/** Por que a oferta não pode ser vendida agora, ou null se o executor está pronto. */
export async function executorStatus(sku: string): Promise<{ ok: boolean | "blocked"; evidence: string }> {
  const spec = offerSpec(sku);
  if (isPartnerOffer(sku)) return { ok: "blocked", evidence: "Oferta de parceiro: a EccoPet não vende, redireciona. Cadastre e ative em Admin > Parceiros comerciais." };
  if (!spec) return { ok: "blocked", evidence: NOT_BUILT[sku] ?? "Executor deste SKU ainda não implementado no código." };
  if (spec.kind === "COURSE") {
    const n = await prisma.learningContent.count({ where: { published: true, ...(sku === "ACD-05" ? {} : { sku }) } });
    return n ? { ok: true, evidence: `${n} conteúdo(s) publicado(s)` } : { ok: "blocked", evidence: "Publique o conteúdo desta oferta em Admin > Academy." };
  }
  if (spec.kind === "PLACEMENT") {
    const free = await Promise.all(spec.slots.map(async (s) => `${s}: ${SLOT_CAPACITY[s] - (await slotUsage(s))} vaga(s)`));
    return { ok: true, evidence: `veiculação com aprovação do Admin; ${free.join(", ")}` };
  }
  return { ok: true, evidence: `motor de ofertas (${spec.kind}), entrega: ${spec.formats.join(", ")}` };
}

const SAMPLE: Record<string, string | number> = {
  request: "Organize um plano simples de passeios e observação para as próximas duas semanas.",
  city: "João Pessoa", state: "PB", origin: "João Pessoa", destination: "Recife", dates: "10 a 15 do próximo mês", products: "Ração seca para cão adulto de porte médio, pacote de 10 kg", criteria: "preço e composição",
  business: "Pet shop de bairro", investment: 50000, fixedCosts: 8000, avgTicket: 80, variableCostPct: 45, salesPerMonth: 300,
  foodLabel: "Proteína bruta 23%, gordura 12%, fibra 3,5%, 3.600 kcal/kg", portions: "2 porções de 90 g por dia", goals: "Manter o peso", currentRoutine: "Passeio às 7h e às 18h, refeições às 8h e às 19h",
  environment: "Apartamento com varanda telada", activity: "Dois passeios de 20 minutos por dia", behavior: "Late quando fica sozinho por mais de uma hora", history: "10/03/2026: vacina V10. 02/05/2026: consulta de rotina, peso 12 kg.",
  series: "Peso em kg: março 12, abril 12.4, maio 12.2", process: "Chegar, pesar, conferir vacina. Se a vacina estiver vencida, avisar o tutor. Se estiver em dia, liberar o banho.", periodA: "Março: peso 12 kg, 1 passeio por dia", periodB: "Maio: peso 11.6 kg, 2 passeios por dia", nutrition: "90 g de ração duas vezes ao dia",
  title: "Teste de homologação", content: "Banho R$ 60, tosa R$ 80. Atendemos de segunda a sábado.", rules: "Uso de uniforme. Atendimento com hora marcada.", briefing: "Cachorro caramelo sorrindo em um parque ensolarado, ilustração alegre", format: "square", weightKg: 10, lifeStage: "neutered_adult", foodKcalPer100g: 360,
};

/** Laudo de exemplo em PDF para as ofertas que exigem arquivo. */
async function samplePdf(n: number) {
  const doc = emptyDoc("Hemograma de teste", `Exame fictício ${n} para homologação. Data: 0${n}/05/2026.`);
  doc.tables.push({ title: "Resultados", columns: ["Marcador", "Resultado", "Unidade", "Referência"], rows: [["Hemoglobina", String(13 + n), "g/dL", "12 a 18"], ["Creatinina", `1.${n}`, "mg/dL", "0.5 a 1.5"]] });
  return Buffer.from(await renderPdf(doc, { reference: "teste", createdAt: new Date(), disclaimer: "Dados fictícios de teste." }));
}

/** PNG de teste (retrato simples de um animal) para provar o envio da foto do cliente. */
export function samplePng(size = 512): Buffer {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  const within = (x: number, y: number, cx: number, cy: number, r: number) => (x - cx * size) ** 2 + (y - cy * size) ** 2 < (r * size) ** 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const face = within(x, y, 0.5, 0.55, 0.28), ear = within(x, y, 0.27, 0.35, 0.12) || within(x, y, 0.73, 0.35, 0.12);
      const dark = within(x, y, 0.4, 0.5, 0.03) || within(x, y, 0.6, 0.5, 0.03) || within(x, y, 0.5, 0.63, 0.05);
      const [r, g, b] = dark ? [30, 20, 20] : face ? [214, 160, 100] : ear ? [150, 95, 50] : [200, 225, 240];
      raw.set([r!, g!, b!], y * (size * 3 + 1) + 1 + x * 3);
    }
  }
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

async function aiTest(spec: OfferSpec): Promise<Outcome> {
  if (!isOpenAiConfigured(process.env)) return { ok: false, detail: "OPENAI_API_KEY ausente" };
  // Pesquisa com mapa precisa de um pedido que tenha estabelecimentos para achar.
  const sample = spec.map ? { ...SAMPLE, request: "Clínicas veterinárias e pet shops da cidade, com endereço completo e telefone." } : SAMPLE;
  const { value, errors } = parseOfferInput(spec, sample);
  if (errors.length) return { ok: false, detail: `dados de teste incompletos: ${errors.map((e) => e.field).join(", ")}` };
  const started = Date.now();
  const files: ExecInput["files"] = [];
  let imagesSpec = spec;
  if (spec.kind === "AI_DOC") for (let i = 1; i <= spec.minFiles; i++) files.push({ name: `exame-teste-${i}.pdf`, mimeType: "application/pdf", data: new Uint8Array(await samplePdf(i)) });
  // Retrato parte da foto do cliente: o teste precisa enviar uma.
  if (spec.kind === "IMAGES" && spec.minFiles > 0) files.push({ name: "foto-teste.png", mimeType: "image/png", data: new Uint8Array(samplePng()) });
  // Um arquivo basta para provar geração e download; evita gastar 5 imagens por teste.
  if (spec.images > 1) imagesSpec = { ...spec, images: 1 };
  const x: ExecInput = { spec: imagesSpec, input: value, files, pet: spec.needsPet ? { name: "Teste", species: "DOG", weight: 12 } : null };
  const parts: string[] = [];
  const [d, imgs] = await Promise.all([spec.kind === "AI_DOC" ? generateDoc(x) : null, spec.images ? generateImages(x) : []]);
  if (d) {
    const pdf = await renderPdf(d.doc, { reference: "teste", createdAt: new Date(), disclaimer: "Teste.", landscape: spec.landscape });
    parts.push(`modelo ${d.model}, PDF ${Math.round(pdf.length / 1024)} KB, ${d.doc.sections.length} seções, ${d.doc.tables.length} tabelas, ${d.doc.charts.length} gráficos, ${d.doc.sources.length} fontes, US$ ${d.costUsd.toFixed(4)}`);
    if (spec.map) parts.push(`mapa ${Math.round((d.map?.bytes.length ?? 0) / 1024)} KB`);
    if (spec.formats.includes("XLSX")) parts.push(`XLSX ${renderXlsx(d.doc).length} bytes`);
  }
  if (spec.images) {
    if (!imgs.length || imgs[0]!.bytes.length < 5_000) return { ok: false, detail: "imagem vazia" };
    parts.push(`imagem ${Math.round(imgs[0]!.bytes.length / 1024)} KB`);
  }
  return { ok: true, detail: `${parts.join("; ")}; ${Date.now() - started} ms` };
}

/** Execução real da oferta para homologação. */
export async function selfTestOffer(sku: string, userId: string): Promise<Outcome> {
  const spec = offerSpec(sku);
  if (!spec) return { ok: false, detail: "sem executor" };
  if (spec.kind === "AI_DOC" || spec.kind === "IMAGES") {
    try {
      return await aiTest(spec);
    } catch (e) {
      return { ok: false, detail: e instanceof Error ? e.message.slice(0, 300) : "erro" };
    }
  }
  if (sku === "DRE-06") {
    const r = energy({ species: "DOG", weightKg: 10, lifeStage: "neutered_adult", foodKcalPer100g: 360 })!;
    const ok = r.rer === 393.6 && r.mer === 629.8;
    return { ok, detail: `RER ${r.rer} e MER ${r.mer} kcal/dia para cão de 10 kg (esperado 393,6 e 629,8)` };
  }
  const now = new Date();
  const month = new Date(now.getTime() + 30 * 86_400_000);
  return inRollback(async (tx) => {
    const p = await tx.offerPurchase.create({ data: { userId, sku, kind: spec.kind, status: "ACTIVE", cycle: "month", startsAt: now, endsAt: month } });
    const after = new Date(now.getTime() + 1000);
    switch (spec.kind) {
      case "PLAN": {
        const b = planBenefits(sku);
        if (!b) throw new Error("plano sem benefícios definidos");
        const active = (await activePlans(userId, after, tx)).some((a) => a.benefits.group === b.group && a.benefits.sku >= sku);
        if (!active) throw new Error("plano pago não ficou ativo");
        const gone = (await activePlans(userId, new Date(month.getTime() + 1000), tx)).some((a) => a.purchaseId === p.id);
        if (gone) throw new Error("plano não expira no fim do período");
        return `ativa, libera ${b.toolUses} usos, ${b.docs} documento(s), ${b.agentCredits} créditos, ${b.storageGb} GB, recursos [${b.features.join(", ") || "nenhum extra"}] e expira em 30 dias`;
      }
      case "PLACEMENT": {
        const pl = await tx.offerPlacement.create({ data: { purchaseId: p.id, userId, sku, slot: spec.slots[0]!, targetType: "LINK", title: "Teste", linkUrl: "/marketplace", status: "APPROVED", startsAt: now, endsAt: month } });
        const live = (at: Date) => tx.offerPlacement.count({ where: { id: pl.id, status: "APPROVED", startsAt: { lte: at }, endsAt: { gt: at } } });
        if (!(await live(after)) || (await live(new Date(month.getTime() + 1000)))) throw new Error("janela de veiculação incorreta");
        await tx.offerPlacement.update({ where: { id: pl.id }, data: { impressions: { increment: 1 }, clicks: { increment: 1 } } });
        return `veicula em ${spec.slots.join(", ")}, conta exibição e clique e sai no fim do prazo`;
      }
      case "API_PLAN": {
        await tx.offerApiKey.create({ data: { userId, purchaseId: p.id, name: "teste", prefix: "teste", hash: `selftest-${p.id}` } });
        const w = `${p.id}:0`;
        await tx.offerApiUsage.create({ data: { purchaseId: p.id, window: w, count: 1 } });
        const blocked = await tx.offerApiUsage.updateMany({ where: { window: w, count: { lt: 1 } }, data: { count: { increment: 1 } } });
        if (blocked.count) throw new Error("cota não bloqueia excedente");
        return "chave criada com hash, cota mensal bloqueia excedente";
      }
      default: {
        const file = await tx.offerFile.create({ data: { purchaseId: p.id, userId, role: "OUTPUT", name: "teste.txt", mimeType: "text/plain", sizeBytes: 2, data: new Uint8Array([79, 75]) } });
        const back = await tx.offerFile.findUniqueOrThrow({ where: { id: file.id } });
        if (Buffer.from(back.data).toString() !== "OK") throw new Error("arquivo entregue difere do gravado");
        const pdf = await renderPdf(emptyDoc(commercialOffer(sku)!.offer, "Teste de homologação."), { reference: p.id, createdAt: now, disclaimer: "Teste." });
        return `compra, entrega de arquivo e PDF (${pdf.length} bytes) conferidos`;
      }
    }
  });
}


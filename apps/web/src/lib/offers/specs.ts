/**
 * Especificação executável de cada oferta da tabela comercial: quem executa, o que
 * o cliente informa e o que é entregue. Módulo puro (sem banco nem OpenAI), usado
 * pela classificação, pelo checkout, pela tela e pelo Test Lab.
 *
 * Uma oferta sem especificação aqui não tem executor e não pode ser vendida.
 */
import { COMMERCIAL_TABLE, commercialOffer, type CommercialOffer } from "@/lib/monetization/commercial-table";

export type OfferKind =
  | "AI_DOC" // documento gerado por IA (PDF e, quando aplicável, XLSX/imagens)
  | "DATA_DOC" // documento montado só com dados registrados na plataforma, sem IA
  | "IMAGES" // imagens geradas por IA
  | "PLAN" // assinatura com franquias e recursos
  | "PERK" // recurso liberado por período
  | "PAGE" // página personalizada (álbum, memorial, página comercial)
  | "PLACEMENT" // veiculação patrocinada com revisão do Admin
  | "TEAM_SERVICE" // serviço prestado pela equipe EccoPet
  | "API_PLAN" // chaves e cota de API
  | "COURSE"; // conteúdo da Academy publicado pelo Admin

export type FieldType = "text" | "textarea" | "number" | "date" | "select" | "url";
export type OfferField = {
  id: string;
  type: FieldType;
  required?: boolean;
  options?: string[];
  min?: number;
  max?: number;
};

export type Audience = "ANY" | "PARTNER" | "ONG";
export type Slot = "FEED" | "MARKETPLACE" | "HOME" | "CAMPAIGNS";

export type OfferSpec = {
  sku: string;
  kind: OfferKind;
  audience: Audience;
  needsPet: boolean;
  fields: OfferField[];
  minFiles: number;
  maxFiles: number;
  /** Formatos entregues ao cliente. */
  formats: Array<"PDF" | "XLSX" | "IMAGE" | "PAGE" | "QR" | "ACCESS" | "REPORT" | "SESSION">;
  images: number;
  webSearch: boolean;
  charts: boolean;
  flow: boolean;
  /** Entrega mapa com marcadores geocodificados. */
  map: boolean;
  landscape: boolean;
  durationDays: number | null;
  slots: Slot[];
  /** Orientação específica do executor, somada ao escopo da tabela. */
  guidance: string;
};

const f = (id: string, type: FieldType = "textarea", extra: Partial<OfferField> = {}): OfferField => ({ id, type, required: true, ...extra });
const opt = (id: string, type: FieldType = "textarea", extra: Partial<OfferField> = {}): OfferField => ({ id, type, required: false, ...extra });

type Partialish = Partial<Omit<OfferSpec, "sku" | "kind">> & { kind: OfferKind };

const UF = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"];

const CLINICAL =
  "Conteúdo informativo. Nunca diagnostique, prescreva, defina dose ou substitua veterinário. Sinal de alerta: oriente atendimento presencial imediato.";

/** Dr. Ecco: pedidos que só dependem do relato e do cadastro do pet. */
const dre = (over: Partial<Partialish> = {}): Partialish => ({
  kind: "AI_DOC",
  needsPet: true,
  fields: [f("request"), opt("context")],
  maxFiles: 3,
  formats: ["PDF"],
  guidance: CLINICAL,
  ...over,
});

const int = (over: Partial<Partialish> = {}): Partialish => ({
  kind: "AI_DOC",
  webSearch: true,
  fields: [f("city", "text"), f("state", "select", { options: UF }), f("request"), opt("criteria")],
  formats: ["PDF", "XLSX"],
  guidance:
    "Use apenas resultados de busca reais. Toda linha de tabela com estabelecimento, produto ou preço precisa de fonte (URL) e da data da consulta. Dado não encontrado vira 'não informado'. Nunca invente endereço, telefone, preço, faturamento ou participação de mercado.",
  ...over,
});

const studioImage = (images: number, over: Partial<Partialish> = {}): Partialish => ({
  kind: "IMAGES",
  images,
  fields: [f("briefing"), opt("style", "text"), f("format", "select", { options: ["square", "portrait", "landscape"] })],
  maxFiles: 1,
  formats: ["IMAGE"],
  ...over,
});

const studioDoc = (over: Partial<Partialish> = {}): Partialish => ({
  kind: "AI_DOC",
  fields: [f("title", "text"), f("content"), opt("audience", "text"), opt("brand", "text")],
  maxFiles: 3,
  formats: ["PDF"],
  guidance: "Use só os fatos, preços, regras e números fornecidos pelo cliente. Falta de dado vai para 'missingData', nunca é preenchida com suposição.",
  ...over,
});

const placement = (slots: Slot[], durationDays: number, over: Partial<Partialish> = {}): Partialish => ({
  kind: "PLACEMENT",
  slots,
  durationDays,
  fields: [f("title", "text"), opt("body", "text"), f("linkUrl", "text")],
  maxFiles: 1,
  formats: ["REPORT"],
  ...over,
});

const team = (fields: OfferField[] = [f("request"), f("contact", "text"), opt("preferredDates", "text")], over: Partial<Partialish> = {}): Partialish => ({
  kind: "TEAM_SERVICE",
  audience: "PARTNER",
  fields,
  maxFiles: 3,
  formats: ["SESSION"],
  ...over,
});

const perk = (over: Partial<Partialish> = {}): Partialish => ({ kind: "PERK", formats: ["ACCESS"], ...over });

const SPECS: Record<string, Partialish> = {
  "EMG-04": dre({ guidance: `Organize os documentos e a cronologia para entregar ao profissional que vai atender. Comece com identificação, alergias, medicamentos em uso e linha do tempo. ${CLINICAL}` }),

  // ── Dr. Ecco ────────────────────────────────────────────────────────────────
  "DRE-06": { kind: "DATA_DOC", needsPet: true, fields: [f("weightKg", "number", { min: 0.1, max: 120 }), f("lifeStage", "select", { options: ["neutered_adult", "intact_adult", "weight_loss", "inactive", "puppy_0_4", "puppy_4_12"] }), opt("foodKcalPer100g", "number", { min: 50, max: 700 })], formats: ["PDF", "XLSX"] },
  "DRE-08": dre({ fields: [f("foodLabel"), f("portions"), opt("context")], guidance: `Compare composição e porções declaradas. ${CLINICAL}` }),
  "DRE-10": dre({ fields: [f("currentRoutine"), opt("goals")], formats: ["PDF", "XLSX"], guidance: `Entregue tabela semanal (dias nas colunas, horários nas linhas). ${CLINICAL}` }),
  "DRE-11": dre({ fields: [f("environment"), f("activity"), opt("context")], guidance: `Indicadores apenas qualitativos. Não crie pontuação clínica. ${CLINICAL}` }),
  "DRE-15": dre({ minFiles: 1, guidance: `Explique somente o que está escrito no laudo enviado. Não interprete a imagem por conta própria. ${CLINICAL}` }),
  "DRE-16": dre({ fields: [opt("context")], minFiles: 2, charts: true, formats: ["PDF", "XLSX"], guidance: `Alinhe exames por data, unidade e referência. Marque o que não é comparável. Cada valor precisa apontar o arquivo de origem. ${CLINICAL}` }),
  "DRE-17": dre({ fields: [opt("context")], minFiles: 2, charts: true, formats: ["PDF", "XLSX"], guidance: `Consolide os painéis com rastreabilidade por arquivo. Valor ilegível é marcado como ilegível. ${CLINICAL}` }),
  "DRE-18": dre({ fields: [f("history")], formats: ["PDF", "XLSX"], guidance: `Entregue linha do tempo em tabela: data, evento, fonte. ${CLINICAL}` }),
  "DRE-19": dre({ minFiles: 1, charts: true, formats: ["PDF", "XLSX"], guidance: `Combine texto, imagens e arquivos. Diga de qual entrada veio cada observação. ${CLINICAL}` }),
  "DRE-21": dre(),
  "DRE-22": dre({ formats: ["XLSX", "PDF"], guidance: `O produto principal é a planilha: devolva todas as tabelas com cabeçalhos e unidades. ${CLINICAL}` }),
  "DRE-23": dre({ fields: [f("series"), opt("context")], charts: true, formats: ["PDF", "XLSX"], guidance: `Gráficos só com os números fornecidos. ${CLINICAL}` }),
  "DRE-24": dre({ fields: [f("process"), opt("context")], flow: true, guidance: `Monte o fluxograma com etapas e decisões do processo informado. ${CLINICAL}` }),
  "DRE-25": dre({ charts: true, images: 2, formats: ["PDF", "IMAGE"], guidance: `Ilustrações educativas, nunca imagens clínicas. ${CLINICAL}` }),
  "DRE-26": dre({ fields: [f("foodLabel"), f("goals"), opt("context")], formats: ["PDF", "XLSX"], guidance: `Plano alimentar informativo com tabela de acompanhamento; nada de dieta terapêutica. ${CLINICAL}` }),
  "DRE-27": dre({ fields: [f("behavior"), f("environment"), opt("context")], formats: ["PDF", "XLSX"], guidance: `Manejo positivo e não invasivo, com etapas e registro de evolução. ${CLINICAL}` }),
  "DRE-28": dre({ fields: [f("currentRoutine"), f("goals")], formats: ["PDF", "XLSX"], guidance: `Calendário semanal e checklist em tabela. ${CLINICAL}` }),
  "DRE-29": dre({ fields: [f("history"), opt("goals")], formats: ["PDF", "XLSX"], guidance: `Tabela de 12 meses a partir do mês atual: mês, ação a discutir com o veterinário, motivo. Não defina data de dose de vacina. ${CLINICAL}` }),
  "DRE-30": dre({ fields: [f("periodA"), f("periodB"), opt("context")], charts: true, formats: ["PDF", "XLSX"], guidance: `Compare os períodos sem inferir causa. ${CLINICAL}` }),
  "DRE-31": dre({ fields: [f("nutrition"), f("behavior"), f("currentRoutine"), f("history")], charts: true, formats: ["PDF", "XLSX"], guidance: `Seções obrigatórias: nutrição, comportamento, rotina, histórico, exames fornecidos, perguntas ao profissional. ${CLINICAL}` }),

  // ── Intelligence ────────────────────────────────────────────────────────────
  "INT-01": int({ map: true }), "INT-02": int({ map: true }), "INT-03": int({ charts: true, map: true }), "INT-04": int(),
  "INT-05": int({ fields: [f("origin", "text"), f("destination", "text"), f("dates", "text"), f("request"), opt("budget", "text")], guidance: "Confira regras de transporte e documentação em fontes oficiais (MAPA/Vigiagro, companhias). Custos são estimativas identificadas, com fonte. Não invente." }),
  "INT-06": int({ map: true }),
  "INT-07": int({ fields: [f("origin", "text"), f("destination", "text"), f("dates", "text"), f("request")], guidance: "Cronograma, documentação, transporte e serviços no destino, com fontes. Identifique custos não confirmados." }),
  "INT-08": int({ fields: [f("request"), opt("criteria"), opt("budget", "text")] }),
  "INT-09": int({ fields: [f("products"), f("criteria")] }),
  "INT-10": int({ charts: true, map: true }), "INT-11": int({ charts: true }),
  "INT-12": int({
    charts: true,
    fields: [f("request"), f("city", "text"), f("investment", "number", { min: 0 }), f("fixedCosts", "number", { min: 0 }), f("avgTicket", "number", { min: 0.01 }), f("variableCostPct", "number", { min: 0, max: 99 }), f("salesPerMonth", "number", { min: 0 })],
    guidance: "Os cálculos financeiros chegam prontos em 'serverCalculations': use-os sem alterar. Explique premissas, riscos e sensibilidade. Não prometa lucro. Dados de mercado exigem fonte.",
  }),
  "INT-13": int({ charts: true, fields: [f("business"), f("city", "text"), f("state", "select", { options: UF }), f("request")] }),

  // ── Studio ──────────────────────────────────────────────────────────────────
  "STU-01": studioImage(1), "STU-02": studioImage(1, { needsPet: false, minFiles: 1 }), "STU-03": studioImage(5),
  "STU-04": { kind: "DATA_DOC", fields: [f("title", "text"), opt("body")], minFiles: 2, maxFiles: 12, formats: ["PDF"] },
  "STU-05": studioDoc({ charts: true }), "STU-06": studioDoc({ flow: true, fields: [f("title", "text"), f("process")] }),
  "STU-07": studioDoc({ images: 1, formats: ["PDF", "IMAGE"] }),
  "STU-08": studioImage(1, { audience: "ANY" }), "STU-09": studioImage(5),
  "STU-10": studioDoc({ fields: [f("title", "text"), f("products"), opt("brand", "text")], maxFiles: 3, formats: ["PDF", "XLSX"] }),
  "STU-11": studioDoc({ landscape: true, charts: true, guidance: "Cada seção é um slide: título curto e até 5 tópicos. Use apenas dados fornecidos pelo cliente." }),
  "STU-12": studioDoc({ images: 3, landscape: true, fields: [f("title", "text"), f("products"), f("content"), opt("brand", "text")], formats: ["PDF", "XLSX", "IMAGE"], guidance: "Kit: apresentação comercial (seções), catálogo (tabela de produtos) e 3 artes. Use apenas dados fornecidos pelo cliente." }),
  "STU-13": studioDoc({ fields: [f("title", "text"), f("content"), f("rules"), opt("brand", "text")] }),
  "STU-14": studioDoc({ charts: true, formats: ["PDF", "XLSX"] }),

  // ── Meu Pet ─────────────────────────────────────────────────────────────────
  "MPT-01": { kind: "DATA_DOC", needsPet: true, formats: ["PDF"] },
  "MPT-02": { kind: "PERK", needsPet: true, fields: [f("contact", "text"), opt("message", "text")], formats: ["QR"] },
  "MPT-04": { kind: "DATA_DOC", needsPet: true, formats: ["PDF", "XLSX"] },
  "MPT-05": { kind: "DATA_DOC", needsPet: true, fields: [opt("context")], maxFiles: 10, formats: ["PDF"] },
  "MPT-06": { kind: "PAGE", fields: [f("title", "text"), opt("body"), f("privacy", "select", { options: ["private", "link"] })], minFiles: 1, maxFiles: 20, formats: ["PAGE", "PDF"] },
  "MPT-07": placement(["HOME", "FEED"], 7, { needsPet: true, fields: [f("body", "text"), f("contact", "text")], maxFiles: 0 }),
  "MPT-08": perk(), "MPT-09": perk(), "MPT-10": perk(),

  // ── Rede social ─────────────────────────────────────────────────────────────
  "SOC-01": perk({ fields: [f("headline", "text"), f("accent", "select", { options: ["green", "yellow", "blue", "purple", "rose"] }), opt("linkUrl", "url")] }),
  "SOC-02": placement(["FEED"], 7, { needsPet: true, fields: [f("title", "text"), opt("body", "text")], maxFiles: 0 }),
  "SOC-03": { kind: "PAGE", fields: [f("title", "text"), opt("body"), f("privacy", "select", { options: ["private", "link"] })], minFiles: 1, maxFiles: 30, formats: ["PAGE", "PDF"] },
  "SOC-04": { kind: "PAGE", fields: [f("title", "text"), f("body"), opt("dates", "text"), f("privacy", "select", { options: ["private", "link"] })], minFiles: 1, maxFiles: 30, formats: ["PAGE", "PDF"] },
  "SOC-05": { kind: "DATA_DOC", formats: ["PDF", "XLSX"] },
  "SOC-06": perk(),
  "SOC-07": { kind: "PAGE", audience: "PARTNER", fields: [f("title", "text"), f("body"), f("contact", "text"), opt("linkUrl", "url")], minFiles: 0, maxFiles: 10, formats: ["PAGE"] },

  // ── Ads ─────────────────────────────────────────────────────────────────────
  "ADS-01": placement(["FEED"], 1), "ADS-02": placement(["FEED"], 7), "ADS-03": placement(["FEED"], 30),
  "ADS-04": placement(["MARKETPLACE"], 7), "ADS-05": placement(["MARKETPLACE"], 30),
  "ADS-06": placement(["MARKETPLACE"], 7), "ADS-07": placement(["MARKETPLACE"], 30),
  "ADS-08": placement(["MARKETPLACE"], 7, { audience: "PARTNER" }), "ADS-09": placement(["MARKETPLACE"], 30, { audience: "PARTNER" }),
  "ADS-10": placement(["MARKETPLACE", "FEED"], 30, { fields: [f("title", "text"), opt("body", "text"), f("linkUrl", "text"), f("state", "select", { options: UF })] }),
  "ADS-11": placement(["MARKETPLACE"], 7, { fields: [f("title", "text"), f("linkUrl", "text"), f("category", "select", { options: ["product", "service", "partner"] })], minFiles: 1 }),
  "ADS-12": placement(["MARKETPLACE"], 30, { fields: [f("title", "text"), f("linkUrl", "text"), f("category", "select", { options: ["product", "service", "partner"] })], minFiles: 1 }),
  "ADS-13": placement(["HOME"], 7, { minFiles: 1 }), "ADS-14": placement(["HOME"], 30, { minFiles: 1 }),
  "ADS-15": placement(["FEED", "MARKETPLACE"], 7),
  "ADS-16": placement(["FEED", "MARKETPLACE"], 15, { fields: [f("title", "text"), opt("body", "text"), f("linkUrl", "text"), opt("state", "select", { options: UF })] }),
  "ADS-17": placement(["FEED", "MARKETPLACE", "HOME"], 30, { fields: [f("title", "text"), opt("body", "text"), f("linkUrl", "text"), opt("state", "select", { options: UF })] }),
  "ADS-18": placement(["FEED", "MARKETPLACE", "HOME"], 30, { fields: [f("title", "text"), opt("body", "text"), f("linkUrl", "text"), f("state", "select", { options: UF })] }),
  "ADS-19": placement(["FEED", "MARKETPLACE", "HOME"], 30),
  "ONG-05": placement(["CAMPAIGNS"], 30), "ONG-06": placement(["CAMPAIGNS", "FEED"], 30),
  "ONG-07": { kind: "DATA_DOC", audience: "ONG", formats: ["PDF", "XLSX"] },

  // ── Business ────────────────────────────────────────────────────────────────
  "BIZ-01": team(), "BIZ-02": team(), "BIZ-03": team(), "BIZ-04": team(), "BIZ-05": team(), "BIZ-06": team(),
  "BIZ-07": perk({ audience: "PARTNER" }), "BIZ-08": perk({ audience: "PARTNER" }),
  "BIZ-09": team(), "BIZ-10": team(), "BIZ-13": team(), "BIZ-14": team(),
  "APX-05": team([f("system", "text"), f("request"), f("contact", "text")], { audience: "ANY" }),
  "APX-06": team([f("request"), f("contact", "text")], { audience: "ANY" }),

  "APX-01": { kind: "API_PLAN", formats: ["ACCESS"] }, "APX-02": { kind: "API_PLAN", formats: ["ACCESS"] },
  "APX-03": { kind: "API_PLAN", formats: ["ACCESS"] }, "APX-04": { kind: "API_PLAN", formats: ["ACCESS"] },
};

for (let i = 2; i <= 16; i++) {
  if (i === 6 || i === 11) continue;
  SPECS[`SUB-${String(i).padStart(2, "0")}`] = { kind: "PLAN", audience: i >= 7 && i <= 10 ? "PARTNER" : "ANY", formats: ["ACCESS"] };
}
for (let i = 1; i <= 7; i++) SPECS[`ACD-0${i}`] = { kind: "COURSE", formats: ["ACCESS"], audience: "ANY" };

const CACHE = new Map<string, OfferSpec>();

export function offerSpec(sku: string): OfferSpec | null {
  const raw = SPECS[sku];
  if (!raw) return null;
  let spec = CACHE.get(sku);
  if (!spec) {
    spec = {
      audience: "ANY", needsPet: false, fields: [], minFiles: 0, maxFiles: 0, formats: [], images: 0, webSearch: false,
      charts: false, flow: false, map: false, landscape: false, durationDays: null, slots: [], guidance: "", ...raw, sku,
    };
    spec.maxFiles = Math.max(spec.maxFiles, spec.minFiles);
    CACHE.set(sku, spec);
  }
  return spec;
}

export function offersWithSpec(): CommercialOffer[] {
  return COMMERCIAL_TABLE.filter((o) => SPECS[o.id]);
}

/** Ofertas que a EccoPet não executa: só aparecem quando o Admin ativa um parceiro. */
const PARTNER_ONLY = new Set(["EMG-01", "EMG-02", "EMG-03", "EMG-05"]);
export function isPartnerOffer(sku: string): boolean {
  const o = commercialOffer(sku);
  return Boolean(o && (o.family === "CAR" || o.family === "PRT" || o.family === "IOT" || PARTNER_ONLY.has(o.id)) && sku !== "CAR-05");
}
/** Ofertas que exigem registro regulatório do parceiro (seguro, plano, veterinário). */
export function requiresRegulatoryId(sku: string): boolean {
  return isPartnerOffer(sku) && !sku.startsWith("IOT-");
}

/**
 * Motivo de a oferta continuar sem executor, para o Admin não ver só "bloqueada".
 * Vender estas hoje seria cobrar por algo que não existe.
 */
export const NOT_BUILT: Record<string, string> = {
  "MPT-03": "Não há limite de perfis de pet hoje: cobrar por perfil adicional não entregaria nada.",
  "CAR-05": "Cobrança B2B da operadora: depende de contrato e de integração com a operadora.",
  "BIZ-11": "White-label mensal: a plataforma ainda não tem ambiente por marca.",
  "BIZ-12": "Implantação white-label: depende do ambiente por marca.",
};

export const CYCLE_DAYS = { month: 30, year: 365 } as const;

export function isRecurring(sku: string): boolean {
  return commercialOffer(sku)?.cycle === "month";
}

export type InputErrors = Array<{ field: string; code: "REQUIRED" | "INVALID" }>;

/** Valida e limpa o formulário da oferta. Só passam campos declarados na especificação. */
export function parseOfferInput(spec: OfferSpec, raw: unknown): { value: Record<string, string | number>; errors: InputErrors } {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const value: Record<string, string | number> = {};
  const errors: InputErrors = [];
  for (const field of spec.fields) {
    const v = src[field.id];
    const text = typeof v === "number" ? String(v) : typeof v === "string" ? v.trim() : "";
    if (!text) {
      if (field.required) errors.push({ field: field.id, code: "REQUIRED" });
      continue;
    }
    if (field.type === "number") {
      const n = Number(text.replace(",", "."));
      if (!Number.isFinite(n) || (field.min !== undefined && n < field.min) || (field.max !== undefined && n > field.max)) {
        errors.push({ field: field.id, code: "INVALID" });
      } else value[field.id] = n;
      continue;
    }
    if (field.type === "select" && !field.options?.includes(text)) {
      errors.push({ field: field.id, code: "INVALID" });
      continue;
    }
    if (field.type === "url" || field.id === "linkUrl") {
      const url = safeLink(text);
      if (!url) errors.push({ field: field.id, code: "INVALID" });
      else value[field.id] = url;
      continue;
    }
    value[field.id] = text.slice(0, field.type === "textarea" ? 8000 : 200);
  }
  return { value, errors };
}

/** Link interno (/caminho) ou https. Nunca javascript:, http ou //host. */
export function safeLink(raw: string): string | null {
  const v = raw.trim();
  if (/^\/(?![/\\])[^\s\\]*$/.test(v)) return v.slice(0, 500);
  return safeHttps(v);
}
export function safeHttps(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:" || u.username || u.password || !u.hostname.includes(".")) return null;
    return u.toString().slice(0, 500);
  } catch {
    return null;
  }
}

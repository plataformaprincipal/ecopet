/**
 * Auditoria por SKU: executor real, integrações, requisitos, entregáveis e
 * estado inicial. Regras derivadas do código existente (dez/2026):
 *  - AI_* (13 ferramentas + plano) têm executor dedicado em lib/ai-commerce e
 *    já eram vendidos → ACTIVE herdado.
 *  - AI-T/P/C usam o executor genérico lib/ai-pfo/run.ts. Os "pfo.*" têm prompt
 *    próprio → READY_FOR_TEST; os demais herdam o prompt clínico do EccoVet
 *    (produto errado) → IN_DEVELOPMENT.
 *  - SAU digital usa lib/commerce-catalog/health-cases.ts (rascunho IA + revisão
 *    por veterinário com CRMV) → HYBRID_EXECUTION.
 *  - ADS não tem executor no código (só catálogo) → IN_DEVELOPMENT.
 *  - ONE/PRO concedem CatalogSubscription mas os benefícios não estão mapeados
 *    → IN_DEVELOPMENT.
 * Nada aqui libera venda: o gate só vende ACTIVE.
 */
import { OFFICIAL_CATALOG } from "@/lib/pricing/catalog";
import type { CatalogItem } from "@/lib/pricing/types";
import type { DeliverableCode, Executor, IntegrationCode, Lifecycle, RequirementCode, SkuProfile } from "./types";
import { offerSpec, type OfferSpec } from "@/lib/offers/specs";
import { COMMERCIAL_TABLE, offerForLegacySku, type CommercialOffer } from "./commercial-table";

/** Comissão da política nova (seção de comissões): 12% produtos/serviços, 8% emergência veterinária. */
export const POLICY_COMMISSION_BPS = { marketplace: 1200, emergencyVet: 800 } as const;

const EMERGENCY_VET_SKUS = new Set(["SAU-004", "SAU-005"]);
/** SAU com rascunho assistivo por IA já implementado (health-cases.ts KIND_BY_SKU). */
const SAU_HYBRID_DIGITAL = new Set(["SAU-006", "SAU-010", "SAU-011", "SAU-012", "SAU-013", "SAU-029"]);
const SAU_TELEHEALTH = new Set(["SAU-007", "SAU-008"]);
const SAU_HUMAN_REVIEW = new Set(["SAU-009", "SAU-030"]);
const PFO_NEEDS_SPEECH = new Set(["AI-C01"]);
const PFO_HUMAN = new Set(["AI-C05"]);
const ADS_MANAGED: Record<string, IntegrationCode[]> = {
  "ADS-005": ["MAPS"],
  "ADS-006": ["MAPS"],
  "ADS-007": ["ADS_META"],
  "ADS-008": ["ADS_META"],
  "ADS-009": ["ADS_GOOGLE"],
  "ADS-010": ["ADS_GOOGLE"],
  "ADS-011": ["ADS_TIKTOK"],
  "ADS-012": ["ADS_TIKTOK"],
  "ADS-013": ["ADS_META", "ADS_GOOGLE", "ADS_TIKTOK"],
  "ADS-014": ["ADS_META", "ADS_GOOGLE", "ADS_TIKTOK"],
};

function price(item: CatalogItem): number | null {
  return item.amountCents ?? item.referenceTutorCents ?? item.providerBaseCents ?? item.referenceTicketCents ?? null;
}

type Draft = {
  executor: Executor;
  lifecycle: Lifecycle;
  grandfathered?: boolean;
  integrations?: IntegrationCode[];
  requirements?: RequirementCode[];
  deliverables?: DeliverableCode[];
  executorRef?: string | null;
  commission?: number | null;
};

function draftFor(item: CatalogItem): Draft {
  const sku = item.sku;
  const pay: IntegrationCode[] = ["MERCADO_PAGO", "EMAIL"];

  if (sku.startsWith("MKT-")) {
    return {
      executor: "PHYSICAL_FULFILLMENT",
      lifecycle: "ACTIVE",
      grandfathered: true,
      integrations: [...pay, "SELLER_MP_OAUTH", "LOGISTICS"],
      requirements: ["SELLER_MP_CONNECTED", "PROVIDER_APPROVED"],
      deliverables: ["PHYSICAL_GOODS"],
      commission: POLICY_COMMISSION_BPS.marketplace,
    };
  }

  if (sku.startsWith("SRV-")) {
    return {
      executor: "HUMAN_PROVIDER",
      lifecycle: "CATALOG_ONLY",
      integrations: [...pay, "SELLER_MP_OAUTH", "MAPS"],
      requirements: ["PROVIDER_APPROVED", "SELLER_MP_CONNECTED"],
      deliverables: ["SERVICE_APPOINTMENT"],
      commission: POLICY_COMMISSION_BPS.marketplace,
    };
  }

  if (sku.startsWith("SAU-")) {
    const commission = EMERGENCY_VET_SKUS.has(sku) ? POLICY_COMMISSION_BPS.emergencyVet : POLICY_COMMISSION_BPS.marketplace;
    if (SAU_HYBRID_DIGITAL.has(sku)) {
      return {
        executor: "HYBRID_EXECUTION",
        lifecycle: "READY_FOR_TEST",
        integrations: [...pay, "OPENAI", "STORAGE"],
        requirements: ["HUMAN_REVIEW"],
        deliverables: ["HEALTH_CASE", "AI_REPORT_PDF"],
        executorRef: "health-cases",
        commission,
      };
    }
    if (SAU_TELEHEALTH.has(sku)) {
      return {
        executor: "HYBRID_EXECUTION",
        lifecycle: "CONTRACT_REQUIRED",
        integrations: [...pay, "TELEHEALTH_VIDEO"],
        requirements: ["LICENSED_VET_CRMV"],
        deliverables: ["HEALTH_CASE", "PROFESSIONAL_DOCUMENT"],
        executorRef: "health-cases",
        commission,
      };
    }
    if (SAU_HUMAN_REVIEW.has(sku)) {
      return {
        executor: "HUMAN_PROVIDER",
        lifecycle: "CONTRACT_REQUIRED",
        integrations: [...pay, "STORAGE"],
        requirements: [sku === "SAU-030" ? "RADIOLOGIST" : "LICENSED_VET_CRMV"],
        deliverables: ["HEALTH_CASE", "PROFESSIONAL_DOCUMENT"],
        executorRef: "health-cases",
        commission,
      };
    }
    if (sku === "SAU-014") {
      return {
        executor: "INTERNAL_AI",
        lifecycle: "IN_DEVELOPMENT",
        integrations: [...pay, "OPENAI"],
        deliverables: ["STRUCTURED_RESULT"],
        commission,
      };
    }
    return {
      executor: "HUMAN_PROVIDER",
      lifecycle: "CONTRACT_REQUIRED",
      integrations: [...pay, "SELLER_MP_OAUTH", "MAPS"],
      requirements: ["LICENSED_VET_CRMV", "PROVIDER_APPROVED", "SELLER_MP_CONNECTED"],
      deliverables: ["SERVICE_APPOINTMENT", "PROFESSIONAL_DOCUMENT"],
      commission,
    };
  }

  if (sku.startsWith("ONE-") || sku.startsWith("PRO-")) {
    const oneOff = item.billingCycle === "once" || item.billingCycle === "session";
    return {
      executor: oneOff ? "HUMAN_PROVIDER" : "SUBSCRIPTION_ENTITLEMENT",
      lifecycle: "IN_DEVELOPMENT",
      integrations: pay,
      requirements: ["PLAN_BENEFITS_MAPPED"],
      deliverables: oneOff ? ["SERVICE_APPOINTMENT"] : ["SUBSCRIPTION_ACCESS"],
    };
  }

  if (sku === "AI_ECCOPET_PLAN") {
    return {
      executor: "SUBSCRIPTION_ENTITLEMENT",
      lifecycle: "ACTIVE",
      grandfathered: true,
      integrations: [...pay, "OPENAI"],
      deliverables: ["SUBSCRIPTION_ACCESS", "AI_REPORT_PDF", "AI_WORKBOOK_XLSX"],
      executorRef: item.capabilityId ?? null,
    };
  }

  if (sku.startsWith("AI_")) {
    return {
      executor: "INTERNAL_AI",
      lifecycle: "ACTIVE",
      grandfathered: true,
      integrations: [...pay, "OPENAI", "STORAGE"],
      deliverables: ["STRUCTURED_RESULT", "AI_REPORT_PDF", "AI_WORKBOOK_XLSX"],
      executorRef: item.capabilityId ?? null,
    };
  }

  if (sku.startsWith("AI-")) {
    if (PFO_HUMAN.has(sku)) {
      return {
        executor: "HUMAN_PROVIDER",
        lifecycle: "CONTRACT_REQUIRED",
        integrations: [...pay, "STORAGE"],
        requirements: ["RADIOLOGIST"],
        deliverables: ["PROFESSIONAL_DOCUMENT"],
        executorRef: item.capabilityId ?? null,
      };
    }
    if (PFO_NEEDS_SPEECH.has(sku)) {
      return {
        executor: "INTERNAL_AI",
        lifecycle: "INTEGRATION_REQUIRED",
        integrations: [...pay, "OPENAI", "SPEECH_TO_TEXT"],
        deliverables: ["STRUCTURED_RESULT"],
        executorRef: item.capabilityId ?? null,
      };
    }
    // Só capabilities "pfo.*" têm prompt e schema próprios no gateway. As demais
    // (concierge, sales_agent…) caem no prompt/schema clínico do EccoVet: executor
    // inadequado ao produto → em desenvolvimento até ganhar protocolo próprio.
    const hasOwnProtocol = Boolean(item.capabilityId?.startsWith("pfo."));
    return {
      executor: "INTERNAL_AI",
      lifecycle: hasOwnProtocol ? "READY_FOR_TEST" : "IN_DEVELOPMENT",
      integrations: [...pay, "OPENAI"],
      requirements: sku.startsWith("AI-C") ? ["HUMAN_REVIEW"] : [],
      deliverables: ["STRUCTURED_RESULT"],
      executorRef: item.capabilityId ?? null,
    };
  }

  if (sku.startsWith("ADS-")) {
    const managed = ADS_MANAGED[sku];
    if (managed) {
      return {
        executor: "HYBRID_EXECUTION",
        lifecycle: "INTEGRATION_REQUIRED",
        integrations: [...pay, ...managed],
        requirements: ["ADS_ACCOUNT_ACCESS"],
        deliverables: ["CAMPAIGN"],
      };
    }
    if (sku === "ADS-015" || sku === "ADS-017") {
      return {
        executor: "INTERNAL_AI",
        lifecycle: "IN_DEVELOPMENT",
        integrations: [...pay, "OPENAI"],
        deliverables: ["CREATIVE_ASSETS"],
      };
    }
    if (sku === "ADS-016") {
      return {
        executor: "INTERNAL_AI",
        lifecycle: "INTEGRATION_REQUIRED",
        integrations: [...pay, "OPENAI", "VIDEO_GENERATION"],
        deliverables: ["CREATIVE_ASSETS"],
      };
    }
    if (sku === "ADS-018") {
      return {
        executor: "HYBRID_EXECUTION",
        lifecycle: "IN_DEVELOPMENT",
        integrations: [...pay, "OPENAI"],
        requirements: ["HUMAN_REVIEW"],
        deliverables: ["CREATIVE_ASSETS"],
      };
    }
    if (sku === "ADS-019") {
      return { executor: "INTERNAL_NATIVE", lifecycle: "CATALOG_ONLY", integrations: pay, deliverables: ["CAMPAIGN"] };
    }
    // ADS-001..004: vitrine patrocinada/boost/brand store — sem executor no código.
    return { executor: "INTERNAL_NATIVE", lifecycle: "IN_DEVELOPMENT", integrations: pay, deliverables: ["CAMPAIGN"] };
  }

  if (sku.startsWith("PRT-")) {
    return {
      executor: "EXTERNAL_API",
      lifecycle: "CONTRACT_REQUIRED",
      integrations: [...pay, "INSURER_API"],
      requirements: ["INSURER_CONTRACT", "SUSEP_LEGAL_REVIEW"],
      deliverables: ["POLICY_DOCUMENT"],
      commission: null,
    };
  }

  if (sku.startsWith("IOT-")) {
    const device = item.pricingMode === "PARTNER_PRODUCT" && item.billingCycle !== "month" && sku !== "IOT-006";
    return {
      executor: device ? "PHYSICAL_FULFILLMENT" : "EXTERNAL_API",
      lifecycle: "INTEGRATION_REQUIRED",
      integrations: [...pay, "IOT_VENDOR", ...(device ? (["LOGISTICS"] as IntegrationCode[]) : [])],
      requirements: ["IOT_SUPPLIER_CONTRACT"],
      deliverables: device ? ["PHYSICAL_GOODS", "DEVICE_DATA"] : ["DEVICE_DATA"],
    };
  }

  if (sku.startsWith("API-")) {
    return {
      executor: sku === "API-004" ? "HUMAN_PROVIDER" : "INTERNAL_NATIVE",
      lifecycle: "IN_DEVELOPMENT",
      integrations: pay,
      requirements: ["API_KEYS_PORTAL"],
      deliverables: ["API_ACCESS"],
    };
  }

  return { executor: "INTERNAL_NATIVE", lifecycle: "DRAFT", integrations: pay };
}

export function classifyCatalogItem(item: CatalogItem): SkuProfile {
  const d = draftFor(item);
  const offer = offerForLegacySku(item.sku);
  // SKU antigo sem entrega e com oferta equivalente na tabela: vende-se só a da tabela.
  if (offer && d.lifecycle === "IN_DEVELOPMENT") d.lifecycle = "DISCONTINUED";
  return {
    sku: item.sku,
    name: item.name,
    suite: item.suite,
    source: "LEGACY",
    family: item.suite,
    supersededBy: offer?.id ?? null,
    replaces: [],
    annualPriceCents: item.annualAmountCents ?? null,
    executor: d.executor,
    defaultLifecycle: d.lifecycle,
    grandfathered: Boolean(d.grandfathered),
    integrations: [...new Set(d.integrations ?? [])],
    requirements: d.requirements ?? [],
    deliverables: d.deliverables ?? [],
    executorRef: d.executorRef ?? null,
    policyCommissionBps: d.commission === undefined ? null : d.commission,
    priceCents: price(item),
    billingCycle: item.billingCycle ?? null,
  };
}

// ── Ofertas da tabela comercial premium (18/12/2026) ─────────────────────────

const PAY: IntegrationCode[] = ["MERCADO_PAGO", "EMAIL"];
/** Dr. Ecco com executor dedicado já em produção (ferramenta AI_* correspondente). */
function liveAiExecutor(offer: CommercialOffer): string | null {
  return offer.legacy.find((s) => s.startsWith("AI_")) ?? null;
}

const KIND_EXECUTOR: Record<OfferSpec["kind"], Executor> = {
  AI_DOC: "INTERNAL_AI",
  IMAGES: "INTERNAL_AI",
  DATA_DOC: "INTERNAL_NATIVE",
  PLAN: "SUBSCRIPTION_ENTITLEMENT",
  PERK: "INTERNAL_NATIVE",
  PAGE: "INTERNAL_NATIVE",
  PLACEMENT: "INTERNAL_NATIVE",
  TEAM_SERVICE: "HUMAN_PROVIDER",
  API_PLAN: "INTERNAL_NATIVE",
  COURSE: "DIGITAL_CONTENT",
};
const KIND_DELIVERABLES: Record<OfferSpec["kind"], DeliverableCode[]> = {
  AI_DOC: ["STRUCTURED_RESULT", "AI_REPORT_PDF"],
  IMAGES: ["CREATIVE_ASSETS"],
  DATA_DOC: ["AI_REPORT_PDF"],
  PLAN: ["SUBSCRIPTION_ACCESS"],
  PERK: ["SUBSCRIPTION_ACCESS"],
  PAGE: ["CREATIVE_ASSETS"],
  PLACEMENT: ["CAMPAIGN"],
  TEAM_SERVICE: ["SERVICE_APPOINTMENT"],
  API_PLAN: ["API_ACCESS"],
  COURSE: ["CREATIVE_ASSETS"],
};
/** Contratos de patrocínio de alto valor: a equipe confirma escopo e espaço antes de abrir a venda. */
const NEEDS_CAPACITY = new Set(["ADS-18", "ADS-19", "ONG-06"]);

/** Oferta com executor no motor lib/offers: pronta para homologação no Test Lab. */
function engineDraft(spec: OfferSpec): Draft {
  const ai = spec.kind === "AI_DOC" || spec.kind === "IMAGES";
  const capacity = spec.kind === "TEAM_SERVICE" || NEEDS_CAPACITY.has(spec.sku);
  return {
    executor: KIND_EXECUTOR[spec.kind],
    lifecycle: "READY_FOR_TEST",
    integrations: [...PAY, ...(ai ? (["OPENAI"] as IntegrationCode[]) : []), ...(spec.map ? (["MAPS"] as IntegrationCode[]) : [])],
    requirements: capacity ? ["TEAM_CAPACITY"] : [],
    deliverables: [
      ...KIND_DELIVERABLES[spec.kind],
      ...(spec.formats.includes("XLSX") ? (["AI_WORKBOOK_XLSX"] as DeliverableCode[]) : []),
      ...(spec.images > 0 && spec.kind === "AI_DOC" ? (["CREATIVE_ASSETS"] as DeliverableCode[]) : []),
    ],
    executorRef: `offers:${spec.kind}`,
  };
}

function offerDraft(o: CommercialOffer): Draft {
  const spec = offerSpec(o.id);
  if (spec) return engineDraft(spec);
  const n = Number(o.id.slice(4));
  const free = o.cycle === "free";
  switch (o.family) {
    case "MKP": {
      const product = n <= 2;
      const vet = n >= 9;
      return product
        ? {
            executor: "PHYSICAL_FULFILLMENT",
            lifecycle: "ACTIVE",
            grandfathered: true,
            integrations: [...PAY, "SELLER_MP_OAUTH", "LOGISTICS"],
            requirements: ["SELLER_MP_CONNECTED", "PROVIDER_APPROVED"],
            deliverables: ["PHYSICAL_GOODS"],
            commission: POLICY_COMMISSION_BPS.marketplace,
          }
        : {
            executor: "HUMAN_PROVIDER",
            lifecycle: vet ? "CONTRACT_REQUIRED" : "CATALOG_ONLY",
            integrations: [...PAY, "SELLER_MP_OAUTH", "MAPS"],
            requirements: vet ? ["LICENSED_VET_CRMV", "PROVIDER_APPROVED", "SELLER_MP_CONNECTED"] : ["PROVIDER_APPROVED", "SELLER_MP_CONNECTED"],
            deliverables: vet ? ["SERVICE_APPOINTMENT", "PROFESSIONAL_DOCUMENT"] : ["SERVICE_APPOINTMENT"],
            commission: POLICY_COMMISSION_BPS.marketplace,
          };
    }
    case "EMG":
      if (free) return { executor: "INTERNAL_NATIVE", lifecycle: "READY_FOR_TEST", integrations: [], deliverables: ["STRUCTURED_RESULT"], commission: null };
      if (n === 4)
        return { executor: "INTERNAL_AI", lifecycle: "IN_DEVELOPMENT", integrations: [...PAY, "OPENAI", "STORAGE"], deliverables: ["AI_REPORT_PDF"], commission: null };
      return {
        executor: n === 5 ? "HYBRID_EXECUTION" : "HUMAN_PROVIDER",
        lifecycle: "CONTRACT_REQUIRED",
        integrations: [...PAY, "MAPS", ...(n === 2 ? (["TELEHEALTH_VIDEO"] as IntegrationCode[]) : [])],
        requirements: ["LICENSED_VET_CRMV"],
        deliverables: ["SERVICE_APPOINTMENT"],
        commission: POLICY_COMMISSION_BPS.emergencyVet,
      };
    case "SUB":
      return {
        executor: "SUBSCRIPTION_ENTITLEMENT",
        lifecycle: free ? "READY_FOR_TEST" : "IN_DEVELOPMENT",
        integrations: free ? [] : PAY,
        requirements: ["PLAN_BENEFITS_MAPPED"],
        deliverables: ["SUBSCRIPTION_ACCESS"],
      };
    case "CRD":
      // Executor: lib/agent/credit-checkout.ts (pedido AI_CREDIT → créditos do EccoPet Agent)
      return { executor: "INTERNAL_NATIVE", lifecycle: "READY_FOR_TEST", integrations: PAY, deliverables: ["SUBSCRIPTION_ACCESS"], executorRef: "agent-credits" };
    case "DRE": {
      const live = liveAiExecutor(o);
      return {
        executor: "INTERNAL_AI",
        lifecycle: live ? "READY_FOR_TEST" : "IN_DEVELOPMENT",
        integrations: [...PAY, "OPENAI", "STORAGE"],
        deliverables: ["STRUCTURED_RESULT", "AI_REPORT_PDF", ...(n === 22 ? (["AI_WORKBOOK_XLSX"] as DeliverableCode[]) : [])],
        executorRef: live,
      };
    }
    case "INT":
      return { executor: "HYBRID_EXECUTION", lifecycle: "INTEGRATION_REQUIRED", integrations: [...PAY, "OPENAI", "MAPS"], deliverables: ["AI_REPORT_PDF", "AI_WORKBOOK_XLSX"] };
    case "STU":
      return { executor: "INTERNAL_AI", lifecycle: "IN_DEVELOPMENT", integrations: [...PAY, "OPENAI", "STORAGE"], deliverables: ["CREATIVE_ASSETS"] };
    case "CAR":
    case "PRT":
      return {
        executor: "EXTERNAL_API",
        lifecycle: "CONTRACT_REQUIRED",
        integrations: [...PAY, "INSURER_API"],
        requirements: ["INSURER_CONTRACT", "SUSEP_LEGAL_REVIEW"],
        deliverables: ["POLICY_DOCUMENT"],
        commission: o.commissionBps,
      };
    case "ADS":
      return { executor: "INTERNAL_NATIVE", lifecycle: "IN_DEVELOPMENT", integrations: PAY, deliverables: ["CAMPAIGN"] };
    case "SOC":
    case "MPT":
      return { executor: "INTERNAL_NATIVE", lifecycle: "IN_DEVELOPMENT", integrations: [...PAY, "STORAGE"], deliverables: ["SUBSCRIPTION_ACCESS"] };
    case "IOT": {
      const device = o.cycle === "once";
      return {
        executor: device ? "PHYSICAL_FULFILLMENT" : "EXTERNAL_API",
        lifecycle: "INTEGRATION_REQUIRED",
        integrations: [...PAY, "IOT_VENDOR", ...(device ? (["LOGISTICS"] as IntegrationCode[]) : [])],
        requirements: ["IOT_SUPPLIER_CONTRACT"],
        deliverables: device ? ["PHYSICAL_GOODS", "DEVICE_DATA"] : ["DEVICE_DATA"],
      };
    }
    case "BIZ":
      return { executor: "HUMAN_PROVIDER", lifecycle: "IN_DEVELOPMENT", integrations: PAY, deliverables: ["SERVICE_APPOINTMENT"] };
    case "APX":
      return { executor: "INTERNAL_NATIVE", lifecycle: "IN_DEVELOPMENT", integrations: PAY, requirements: ["API_KEYS_PORTAL"], deliverables: ["API_ACCESS"] };
    case "ACD":
      return { executor: "DIGITAL_CONTENT", lifecycle: "IN_DEVELOPMENT", integrations: PAY, deliverables: ["CREATIVE_ASSETS"] };
    case "ONG":
      return free
        ? { executor: "INTERNAL_NATIVE", lifecycle: "READY_FOR_TEST", integrations: [], deliverables: ["STRUCTURED_RESULT"], commission: null }
        : { executor: "INTERNAL_NATIVE", lifecycle: "IN_DEVELOPMENT", integrations: PAY, deliverables: ["CAMPAIGN"] };
    default:
      return { executor: "INTERNAL_NATIVE", lifecycle: "DRAFT", integrations: PAY };
  }
}

export function classifyOffer(o: CommercialOffer): SkuProfile {
  const d = offerDraft(o);
  return {
    sku: o.id,
    name: o.offer,
    suite: o.family,
    source: "TABLE",
    family: o.family,
    supersededBy: null,
    replaces: o.legacy,
    annualPriceCents: o.annualCents,
    executor: d.executor,
    defaultLifecycle: d.lifecycle,
    grandfathered: Boolean(d.grandfathered),
    integrations: [...new Set(d.integrations ?? [])],
    requirements: d.requirements ?? [],
    deliverables: d.deliverables ?? [],
    executorRef: d.executorRef ?? null,
    policyCommissionBps: d.commission === undefined ? (o.commissionBps ?? null) : d.commission,
    priceCents: o.priceCents,
    billingCycle: o.cycle,
  };
}

let cache: SkuProfile[] | null = null;

/** Todas as ofertas da tabela comercial + todos os SKUs legados do catálogo oficial. */
export function allSkuProfiles(): SkuProfile[] {
  if (!cache) cache = [...COMMERCIAL_TABLE.map(classifyOffer), ...OFFICIAL_CATALOG.map(classifyCatalogItem)];
  return cache;
}

export function skuProfile(sku: string): SkuProfile | undefined {
  return allSkuProfiles().find((p) => p.sku === sku);
}

/**
 * Cruzamento das ferramentas de IA (AI_*) e do Plano com a tabela comercial premium.
 *
 * Decisão do dono (18/12/2026): a tabela vale para tudo, inclusive as 13 ferramentas e o
 * Plano. A troca de preço NÃO é silenciosa: o Admin aplica por SKU em /admin/monetizacao,
 * gerando nova versão de AIProductPrice (ADMIN_CONFIRMED) com as condições da oferta.
 * Quem já comprou mantém as condições do pedido (gravadas no item do pedido).
 */
import { AI_COMMERCE_PRODUCTS, AI_PLAN_PRODUCT, type AiCommerceProductDef } from "@/lib/ai-commerce/catalog";
import { getCatalogBySku } from "@/lib/pricing/catalog";
import { offerForLegacySku, type CommercialOffer } from "./commercial-table";

export type AiBillingTerms = {
  billingType: "ONE_TIME" | "SUBSCRIPTION" | "ACTIVATION";
  usageLimit: number;
};

export type AiPriceCrossRef = {
  sku: string;
  name: string;
  offerId: string | null;
  offerName: string | null;
  currentPriceCents: number;
  currentTerms: AiBillingTerms;
  tablePriceCents: number | null;
  tableAnnualCents: number | null;
  tableTerms: AiBillingTerms | null;
  /** Custo de referência por uso (catálogo oficial ÷ usos do plano atual). */
  costPerUseCents: number | null;
  /** Margem bruta por compra no preço da tabela, antes da taxa do Mercado Pago e impostos. */
  tableGrossMarginCents: number | null;
  tableGrossMarginBps: number | null;
  capabilityId: string;
  /** Sem oferta na tabela: mantém o preço atual até decisão do dono. */
  status: "TABLE_MATCH" | "NO_TABLE_OFFER";
};

function defTerms(def: AiCommerceProductDef): AiBillingTerms {
  return { billingType: def.billingType as AiBillingTerms["billingType"], usageLimit: def.usageLimit };
}

/** Condições de venda derivadas da oferta: "Avulso" = 1 uso; mensal mantém a franquia atual. */
export function termsFromOffer(offer: CommercialOffer, def: AiCommerceProductDef): AiBillingTerms {
  if (offer.cycle === "month") return { billingType: "SUBSCRIPTION", usageLimit: def.usageLimit };
  if (def.billingType === "ACTIVATION") return { billingType: "ACTIVATION", usageLimit: 1 };
  return { billingType: "ONE_TIME", usageLimit: 1 };
}

export function aiPriceCrossRef(def: AiCommerceProductDef): AiPriceCrossRef {
  const catalog = getCatalogBySku(def.sku);
  const offer = offerForLegacySku(def.sku);
  const currentPriceCents = catalog?.amountCents ?? 0;
  const cost = catalog?.costReferenceCents ?? null;
  const costPerUseCents = cost != null ? Math.round(cost / Math.max(1, def.usageLimit)) : null;
  const tableTerms = offer ? termsFromOffer(offer, def) : null;
  const tablePriceCents = offer?.priceCents ?? null;
  const tableCost = costPerUseCents != null && tableTerms ? costPerUseCents * tableTerms.usageLimit : null;
  const margin = tablePriceCents != null && tableCost != null ? tablePriceCents - tableCost : null;
  return {
    sku: def.sku,
    name: def.name,
    offerId: offer?.id ?? null,
    offerName: offer?.offer ?? null,
    currentPriceCents,
    currentTerms: defTerms(def),
    tablePriceCents,
    tableAnnualCents: offer?.annualCents ?? null,
    tableTerms,
    costPerUseCents,
    tableGrossMarginCents: margin,
    tableGrossMarginBps:
      margin != null && tablePriceCents ? Math.round((margin / tablePriceCents) * 10_000) : null,
    capabilityId: def.capabilityId,
    status: offer && tablePriceCents != null ? "TABLE_MATCH" : "NO_TABLE_OFFER",
  };
}

export function allAiPriceCrossRefs(): AiPriceCrossRef[] {
  return [AI_PLAN_PRODUCT, ...AI_COMMERCE_PRODUCTS].map(aiPriceCrossRef);
}

export function aiDefForSku(sku: string): AiCommerceProductDef | undefined {
  return [AI_PLAN_PRODUCT, ...AI_COMMERCE_PRODUCTS].find((d) => d.sku === sku);
}

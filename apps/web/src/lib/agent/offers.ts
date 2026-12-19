import "server-only";
import { COMMERCIAL_TABLE } from "@/lib/monetization/commercial-table";
import { checkSkuSellable } from "@/lib/monetization/gate";

/** Ofertas da tabela comercial que monetizam o agente: pacotes de créditos (CRD) e planos AI (SUB-11..16). */
const AGENT_OFFER_IDS = new Set(["SUB-11", "SUB-12", "SUB-13", "SUB-14", "SUB-15", "SUB-16"]);

export function agentOfferRows() {
  return COMMERCIAL_TABLE.filter((o) => o.family === "CRD" || AGENT_OFFER_IDS.has(o.id));
}

/** Cada oferta passa pelo gate único: só ACTIVE aparece como comprável. */
export async function agentOffersWithGate() {
  const rows = agentOfferRows();
  const gates = await Promise.all(rows.map((o) => checkSkuSellable(o.id)));
  return rows.map((o, i) => ({
    sku: o.id,
    family: o.family,
    name: o.offer,
    priceLabel: o.priceLabel,
    priceCents: o.priceCents,
    cycle: o.cycle,
    credits: o.family === "CRD" ? Number(o.offer.replace(/\D/g, "")) || null : null,
    sellable: gates[i].sellable,
    lifecycle: gates[i].lifecycle,
  }));
}

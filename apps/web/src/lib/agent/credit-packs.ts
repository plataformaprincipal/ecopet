import { commercialOffer } from "@/lib/monetization/commercial-table";

/** Quantos créditos um pacote CRD-NN entrega ("1.000 créditos" → 1000). */
export function creditsForOffer(sku: string): number | null {
  const o = commercialOffer(sku);
  if (!o || o.family !== "CRD") return null;
  const n = Number(o.offer.replace(/\D/g, ""));
  return Number.isInteger(n) && n > 0 ? n : null;
}

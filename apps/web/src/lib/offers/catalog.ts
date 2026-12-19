import "server-only";
import { COMMERCIAL_TABLE } from "@/lib/monetization/commercial-table";
import { lifecycleMap } from "@/lib/monetization/registry";
import { planCovering } from "./entitlements";
import { activePartnersBySku } from "./partners";
import { planBenefits } from "./plans";
import { offerSpec } from "./specs";

/** Vitrine: só o que pode ser comprado agora ou que tem parceiro ativo. */
export async function storefront(params: { families?: string[]; userId?: string | null }) {
  const offers = COMMERCIAL_TABLE.filter((o) => !params.families?.length || params.families.includes(o.family));
  const [states, partners] = await Promise.all([lifecycleMap(), activePartnersBySku()]);
  const rows = [];
  for (const o of offers) {
    const spec = offerSpec(o.id);
    const sellable = Boolean(spec) && states.get(o.id) === "ACTIVE";
    const channel = partners.get(o.id) ?? [];
    if (!sellable && !channel.length) continue;
    rows.push({
      sku: o.id, family: o.family, name: o.offer, deliver: o.deliver, cycle: o.cycle,
      // Oferta de parceiro não mostra preço da EccoPet: quem define é o parceiro.
      priceCents: sellable ? o.priceCents : null, annualCents: sellable ? o.annualCents : null,
      kind: spec?.kind ?? null, audience: spec?.audience ?? "ANY", needsPet: spec?.needsPet ?? false, formats: spec?.formats ?? [],
      benefits: planBenefits(o.id) ?? null, partners: sellable ? [] : channel,
      includedInPlan: sellable && params.userId ? Boolean(await planCovering(params.userId, o.id)) : false,
    });
  }
  return rows;
}
export type StoreOffer = Awaited<ReturnType<typeof storefront>>[number];

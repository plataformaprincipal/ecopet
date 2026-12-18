/** Condições de uma compra de IA, congeladas em OrderItem.metadata.terms no checkout. */
export type PurchasedTerms = { billingType: string; usageLimit: number };

/** Lê as condições congeladas em OrderItem.metadata.terms (null se ausentes ou inválidas). */
export function purchasedTermsFromMetadata(metadata: unknown): PurchasedTerms | null {
  const terms = (metadata as { terms?: unknown } | null)?.terms as Partial<PurchasedTerms> | undefined;
  if (!terms || typeof terms.usageLimit !== "number" || terms.usageLimit < 1) return null;
  if (!["ONE_TIME", "SUBSCRIPTION", "ACTIVATION"].includes(String(terms.billingType))) return null;
  return { billingType: String(terms.billingType), usageLimit: Math.floor(terms.usageLimit) };
}

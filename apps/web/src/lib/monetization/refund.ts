import { refundPolicyForSku } from "@/lib/commerce-catalog/refund-policy";
import type { SkuProfile } from "./types";

/**
 * Regra de reembolso aplicável a um SKU (código curto, auditável):
 *  - legado: DEFAULT_REFUND_POLICIES por prefixo (MKT-, SRV-, SAU-, ONE-, PRO-, PRT-, ADS-);
 *  - IA (legado AI*) e ofertas digitais da tabela: estorno integral se a entrega não ocorrer
 *    (utilização não consumida), conforme política de IA vigente;
 *  - demais famílias da tabela seguem a regra equivalente do legado.
 * null = sem regra definida (o Test Lab reprova).
 */
export function refundRule(p: Pick<SkuProfile, "sku" | "source" | "family">): string | null {
  if (p.source === "LEGACY") {
    const rule = refundPolicyForSku(p.sku);
    if (p.sku.startsWith(rule.skuPattern)) return `${rule.skuPattern}* ${rule.afterStartPolicy}`;
    return p.sku.startsWith("AI") ? "AI NOT_DELIVERED_FULL_REFUND" : null;
  }
  switch (p.family) {
    case "MKP":
      return p.sku <= "MKP-02" ? "MKT-* SKU_SPECIFIC" : "SRV-* SKU_SPECIFIC";
    case "EMG":
      return "EMG NO_PROFESSIONAL_NO_CHARGE";
    case "SUB":
    case "SOC":
    case "APX":
      return "PERIOD_END";
    case "CAR":
    case "PRT":
      return "PRT-* OPERATOR_RULE";
    case "ADS":
      return "ADS-* PRORATA_UNUSED";
    case "IOT":
      return "MKT-* SKU_SPECIFIC";
    case "DRE":
    case "INT":
    case "STU":
    case "CRD":
    case "MPT":
    case "ACD":
    case "BIZ":
    case "ONG":
      return "DIGITAL NOT_DELIVERED_FULL_REFUND";
    default:
      return null;
  }
}

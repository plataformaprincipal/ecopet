/**
 * Benefícios de cada assinatura, com números. É a única fonte: a tela mostra estes
 * valores e o servidor aplica os mesmos. Mudou aqui, mudou na venda e no uso.
 */
import { commercialOffer } from "@/lib/monetization/commercial-table";

export type PlanGroup = "ONE" | "PRO" | "AI";
export type PlanFeature = "family" | "sales_report" | "crm" | "product_report" | "team" | "units" | "api" | "ads";

export type PlanBenefits = {
  sku: string;
  group: PlanGroup;
  /** Usos por mês das 13 ferramentas do Dr. Ecco. */
  toolUses: number;
  /** Documentos inclusos por mês (ofertas de IA e relatórios até `docMaxCents`). */
  docs: number;
  docMaxCents: number;
  /** Créditos do EccoPet Agent por mês. */
  agentCredits: number;
  storageGb: number;
  /** Pessoas além do titular (família ou equipe). */
  seats: number;
  units: number;
  apiCalls: number;
  /** Destaques de 7 dias no marketplace inclusos por mês. */
  ads: number;
  features: PlanFeature[];
};

const p = (sku: string, group: PlanGroup, v: Partial<Omit<PlanBenefits, "sku" | "group">>): PlanBenefits => ({
  sku, group, toolUses: 0, docs: 0, docMaxCents: 0, agentCredits: 0, storageGb: 0, seats: 0, units: 0, apiCalls: 0, ads: 0, features: [], ...v,
});

export const PLANS: PlanBenefits[] = [
  p("SUB-02", "ONE", { toolUses: 20, docs: 1, docMaxCents: 3990, agentCredits: 50, storageGb: 5 }),
  p("SUB-03", "ONE", { toolUses: 40, docs: 2, docMaxCents: 6990, agentCredits: 100, storageGb: 10 }),
  p("SUB-04", "ONE", { toolUses: 60, docs: 3, docMaxCents: 7990, agentCredits: 200, storageGb: 20, seats: 4, features: ["family"] }),
  p("SUB-05", "ONE", { toolUses: 100, docs: 5, docMaxCents: 9990, agentCredits: 300, storageGb: 50, seats: 6, features: ["family"] }),
  p("SUB-07", "PRO", { agentCredits: 100, docs: 1, docMaxCents: 6990, storageGb: 10, features: ["sales_report"] }),
  p("SUB-08", "PRO", { agentCredits: 300, docs: 2, docMaxCents: 9990, storageGb: 20, features: ["sales_report", "product_report", "crm"] }),
  p("SUB-09", "PRO", { agentCredits: 700, docs: 4, docMaxCents: 14990, storageGb: 50, seats: 3, ads: 1, features: ["sales_report", "product_report", "crm", "team", "ads"] }),
  p("SUB-10", "PRO", { agentCredits: 1500, docs: 8, docMaxCents: 24990, storageGb: 100, seats: 10, units: 5, apiCalls: 10_000, ads: 2, features: ["sales_report", "product_report", "crm", "team", "units", "api", "ads"] }),
  p("SUB-12", "AI", { toolUses: 30, docs: 1, docMaxCents: 3990, agentCredits: 100 }),
  p("SUB-13", "AI", { toolUses: 70, docs: 3, docMaxCents: 6990, agentCredits: 250 }),
  p("SUB-14", "AI", { toolUses: 130, docs: 6, docMaxCents: 9990, agentCredits: 500 }),
  p("SUB-15", "AI", { toolUses: 300, docs: 12, docMaxCents: 19990, agentCredits: 1200 }),
  p("SUB-16", "AI", { toolUses: 600, docs: 25, docMaxCents: 19990, agentCredits: 3000, apiCalls: 10_000, features: ["api"] }),
];

export function planBenefits(sku: string): PlanBenefits | undefined {
  return PLANS.find((x) => x.sku === sku);
}

/** Cota gratuita de documentos e fotos enviados às ofertas (sem plano). */
export const FREE_STORAGE_GB = 1;
export const STORAGE_PERK_GB: Record<string, number> = { "MPT-08": 5, "MPT-09": 20, "MPT-10": 50 };
export const API_PLAN_CALLS: Record<string, number> = { "APX-01": 5_000, "APX-02": 25_000, "APX-03": 100_000, "APX-04": 400_000 };
export const API_PLAN_KEYS: Record<string, number> = { "APX-01": 1, "APX-02": 3, "APX-03": 10, "APX-04": 25 };

/** Famílias cujos documentos entram na franquia dos planos. */
export function coveredByPlan(plan: PlanBenefits, sku: string): "docs" | "ads" | null {
  const o = commercialOffer(sku);
  if (!o || o.priceCents === null) return null;
  if (plan.ads > 0 && (sku === "ADS-04" || sku === "ADS-06")) return "ads";
  if (plan.docs <= 0 || o.priceCents > plan.docMaxCents || o.cycle !== "once") return null;
  if (o.family === "DRE" || o.family === "INT" || o.id === "MPT-01" || o.id === "MPT-04" || o.id === "EMG-04") return "docs";
  if (plan.group === "PRO" && /^STU-(05|06|07|10|11)$/.test(sku)) return "docs";
  return null;
}

const DAY = 86_400_000;
/** Janela mensal do plano, contada a partir do início da assinatura (não do mês civil). */
export function planWindow(startsAt: Date, now: Date): { index: number; from: Date; to: Date } {
  const index = Math.max(0, Math.floor((now.getTime() - startsAt.getTime()) / (30 * DAY)));
  const from = new Date(startsAt.getTime() + index * 30 * DAY);
  return { index, from, to: new Date(from.getTime() + 30 * DAY) };
}

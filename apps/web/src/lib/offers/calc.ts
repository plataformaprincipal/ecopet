/** Cálculos determinísticos das ofertas (sem IA). */
import type { WorkbookSheet } from "@/lib/ai-commerce/workbook";

const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

/** Fatores de MER usuais em material de referência clínica (cães e gatos). */
export const MER_FACTORS: Record<"DOG" | "CAT", Record<string, number>> = {
  DOG: { neutered_adult: 1.6, intact_adult: 1.8, weight_loss: 1.0, inactive: 1.2, puppy_0_4: 3.0, puppy_4_12: 2.0 },
  CAT: { neutered_adult: 1.2, intact_adult: 1.4, weight_loss: 0.8, inactive: 1.0, puppy_0_4: 2.5, puppy_4_12: 2.5 },
};

export function energy(params: { species: string; weightKg: number; lifeStage: string; foodKcalPer100g?: number }) {
  const table = MER_FACTORS[params.species as "DOG" | "CAT"];
  const factor = table?.[params.lifeStage];
  if (!factor || !(params.weightKg > 0)) return null;
  const rer = 70 * Math.pow(params.weightKg, 0.75);
  const mer = rer * factor;
  const grams = params.foodKcalPer100g ? (mer / params.foodKcalPer100g) * 100 : null;
  return { rer: round(rer), factor, mer: round(mer), gramsPerDay: grams === null ? null : round(grams, 0) };
}

export type FeasibilityInput = { investment: number; fixedCosts: number; avgTicket: number; variableCostPct: number; salesPerMonth: number };

export function feasibility(i: FeasibilityInput) {
  const margin = i.avgTicket * (1 - i.variableCostPct / 100);
  const breakEvenSales = margin > 0 ? Math.ceil(i.fixedCosts / margin) : null;
  const scenario = (name: string, factor: number) => {
    const sales = i.salesPerMonth * factor;
    const revenue = sales * i.avgTicket;
    const result = sales * margin - i.fixedCosts;
    return { name, factor, sales: round(sales), revenue: round(revenue, 2), result: round(result, 2), paybackMonths: result > 0 ? round(i.investment / result) : null };
  };
  return {
    contributionMargin: round(margin, 2),
    breakEvenSales,
    breakEvenRevenue: breakEvenSales === null ? null : round(breakEvenSales * i.avgTicket, 2),
    scenarios: [scenario("Pessimista (-40%)", 0.6), scenario("Conservador (-20%)", 0.8), scenario("Informado pelo cliente", 1)],
  };
}

/** Planilha recalculável: mudar a coluna B de "Premissas" refaz tudo. */
export function feasibilityWorkbook(i: FeasibilityInput): WorkbookSheet[] {
  const r = feasibility(i);
  return [
    {
      name: "Premissas",
      headers: ["Premissa", "Valor"],
      rows: [
        ["Investimento inicial (R$)", i.investment],
        ["Custos fixos por mês (R$)", i.fixedCosts],
        ["Ticket médio (R$)", i.avgTicket],
        ["Custo variável (%)", i.variableCostPct],
        ["Vendas por mês", i.salesPerMonth],
        ["Margem de contribuição por venda (R$)", { formula: "B4*(1-B5/100)", value: r.contributionMargin }],
        ["Ponto de equilíbrio (vendas/mês)", { formula: 'IF(B7>0,ROUNDUP(B3/B7,0),"sem equilíbrio")', value: r.breakEvenSales ?? undefined }],
      ],
    },
    {
      name: "Cenários",
      headers: ["Cenário", "Fator", "Vendas/mês", "Receita (R$)", "Resultado (R$)", "Retorno (meses)"],
      rows: r.scenarios.map((s, k) => {
        const n = k + 2;
        return [
          s.name,
          s.factor,
          { formula: `Premissas!B6*B${n}`, value: s.sales },
          { formula: `C${n}*Premissas!B4`, value: s.revenue },
          { formula: `C${n}*Premissas!B7-Premissas!B3`, value: s.result },
          { formula: `IF(E${n}>0,Premissas!B2/E${n},"não retorna")`, value: s.paybackMonths ?? undefined },
        ];
      }),
    },
  ];
}

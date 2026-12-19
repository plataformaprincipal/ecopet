import { z } from "zod";

/** Documento entregue ao cliente: uma estrutura única, renderizada em PDF, XLSX e na tela. */
export const offerDocSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  sections: z.array(z.object({ heading: z.string(), paragraphs: z.array(z.string()), bullets: z.array(z.string()) })),
  tables: z.array(z.object({ title: z.string(), columns: z.array(z.string()), rows: z.array(z.array(z.string())) })),
  charts: z.array(
    z.object({
      title: z.string(),
      kind: z.enum(["bar", "line"]),
      unit: z.string(),
      labels: z.array(z.string()),
      series: z.array(z.object({ name: z.string(), values: z.array(z.number()) })),
    })
  ),
  flow: z.array(z.object({ id: z.string(), label: z.string(), kind: z.enum(["step", "decision"]), next: z.array(z.object({ to: z.string(), when: z.string() })) })),
  sources: z.array(z.object({ title: z.string(), url: z.string(), consultedAt: z.string() })),
  alerts: z.array(z.string()),
  missingData: z.array(z.string()),
  limitations: z.array(z.string()),
});
export type OfferDoc = z.infer<typeof offerDocSchema>;

const str = { type: "string" };
const strs = { type: "array", items: str };
const obj = (properties: Record<string, unknown>) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });
const arr = (items: unknown) => ({ type: "array", items });

export const offerDocJsonSchema: Record<string, unknown> = obj({
  title: str,
  summary: str,
  sections: arr(obj({ heading: str, paragraphs: strs, bullets: strs })),
  tables: arr(obj({ title: str, columns: strs, rows: arr(strs) })),
  charts: arr(obj({ title: str, kind: { type: "string", enum: ["bar", "line"] }, unit: str, labels: strs, series: arr(obj({ name: str, values: arr({ type: "number" }) })) })),
  flow: arr(obj({ id: str, label: str, kind: { type: "string", enum: ["step", "decision"] }, next: arr(obj({ to: str, when: str })) })),
  sources: arr(obj({ title: str, url: str, consultedAt: str })),
  alerts: strs,
  missingData: strs,
  limitations: strs,
});

/** Documento sem nenhum conteúdo além do resumo não é entrega. */
export function hasContent(doc: OfferDoc): boolean {
  return doc.sections.length > 0 || doc.tables.length > 0 || doc.flow.length > 0;
}

export function emptyDoc(title: string, summary: string): OfferDoc {
  return { title, summary, sections: [], tables: [], charts: [], flow: [], sources: [], alerts: [], missingData: [], limitations: [] };
}

/** Remove o que não pode ir ao cliente: gráfico sem dado, linha torta, link que não é https, seta para etapa inexistente. */
export function sanitizeDoc(doc: OfferDoc): OfferDoc {
  const ids = new Set(doc.flow.map((s) => s.id));
  return {
    ...doc,
    tables: doc.tables
      .filter((t) => t.columns.length > 0 && t.rows.length > 0)
      .map((t) => ({ ...t, rows: t.rows.map((r) => t.columns.map((_, i) => r[i] ?? "")) })),
    charts: doc.charts
      .map((c) => ({ ...c, series: c.series.filter((s) => s.values.length === c.labels.length && s.values.every(Number.isFinite)) }))
      .filter((c) => c.labels.length > 0 && c.series.length > 0),
    flow: doc.flow.map((s) => ({ ...s, next: s.next.filter((n) => ids.has(n.to)) })),
    sources: doc.sources.filter((s) => /^https:\/\//.test(s.url)),
  };
}

/**
 * Números de gráfico que não aparecem no que o cliente enviou nem nos cálculos do
 * servidor. Só se aplica quando a entrada é texto: arquivo enviado não é legível aqui.
 */
export function chartNumbersNotInInput(doc: OfferDoc, inputText: string): number[] {
  const seen = new Set<number>();
  for (const m of inputText.matchAll(/-?\d+(?:[.,]\d+)*/g)) {
    const raw = m[0];
    seen.add(Number(raw.replace(",", ".")));
    seen.add(Number(raw.replace(/\./g, "").replace(",", ".")));
  }
  return doc.charts.flatMap((c) => c.series.flatMap((s) => s.values)).filter((v) => !seen.has(v));
}

import { getCatalogBySku } from "@/lib/pricing/catalog";
import { refundRule } from "./refund";
import type { SkuState } from "./types";

/** Colunas da matriz por SKU (seção "relatório final" da política). i18n: mon.col.<id>. */
export const MATRIX_COLUMNS = [
  "sku",
  "product",
  "price",
  "executor",
  "integration",
  "deliverables",
  "cost",
  "margin",
  "payment",
  "execution",
  "delivery",
  "refund",
  "test",
  "homologation",
  "status",
] as const;
export type MatrixColumn = (typeof MATRIX_COLUMNS)[number];

export type Translate = (key: string) => string;

function money(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "—";
  return `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;
}

export function matrixRow(s: SkuState, t: Translate): Record<MatrixColumn, string> {
  const item = getCatalogBySku(s.sku);
  const cost = s.source === "LEGACY" ? (item?.costReferenceCents ?? null) : null;
  const margin =
    cost !== null && s.priceCents && s.priceCents > 0 ? `${Math.round(((s.priceCents - cost) / s.priceCents) * 100)}%` : "—";
  const executorReady = s.lifecycle === "ACTIVE" || s.lifecycle === "HOMOLOGATED" || s.lifecycle === "PENDING_ADMIN_APPROVAL";
  return {
    sku: s.sku,
    product: s.name,
    price: `${money(s.priceCents)}${s.billingCycle ? ` / ${t(`mon.cycle.${s.billingCycle}`)}` : ""}`,
    executor: t(`mon.exec.${s.executor}`),
    integration: s.integrations.map((c) => t(`mon.int.${c}`)).join("; "),
    deliverables: s.deliverables.map((c) => t(`mon.del.${c}`)).join("; "),
    cost: cost !== null ? `${money(cost)} (${t("mon.matrix.reference")})` : "—",
    margin,
    payment: "Mercado Pago",
    execution: executorReady ? t("mon.matrix.ready") : t("mon.matrix.pending"),
    delivery: s.deliverables.length ? t("mon.matrix.defined") : t("mon.matrix.pending"),
    refund: refundRule(s) ?? "—",
    test: s.lastTest ? `${t(`mon.result.${s.lastTest.result}`)} (${s.lastTest.createdAt.slice(0, 10)})` : t("mon.result.NOT_TESTED"),
    homologation: s.homologatedAt
      ? s.homologatedAt.slice(0, 10)
      : s.grandfathered
        ? s.approvedAt
          ? `${t("mon.matrix.grandfatheredApproved")} ${s.approvedAt.slice(0, 10)}`
          : t("mon.matrix.grandfathered")
        : "—",
    status: t(`mon.state.${s.lifecycle}`),
  };
}

export function matrixHeaders(t: Translate): string[] {
  return MATRIX_COLUMNS.map((c) => t(`mon.col.${c}`));
}

export function toCsv(headers: string[], rows: string[][]): string {
  const esc = (v: string) => (/[",;\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return "\uFEFF" + [headers, ...rows].map((r) => r.map(esc).join(",")).join("\r\n") + "\r\n";
}

// ── PDF paisagem A4 com tabela (Helvetica, WinAnsi) ─────────────────────────
function pdfText(s: string): string {
  // WinAnsi cobre os acentos do pt/es; caracteres fora viram "?".
  const latin = Array.from(s)
    .map((ch) => (ch.charCodeAt(0) <= 0xff ? ch : ch === "—" ? "-" : "?"))
    .join("");
  return latin.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

const COL_WEIGHTS = [5, 11, 7, 7, 10, 10, 6, 4, 5, 5, 5, 6, 7, 6, 7];

export function toPdf(params: {
  title: string;
  subtitle: string;
  headers: string[];
  rows: string[][];
  /** Pesos das colunas; padrão = matriz de monetização (ou colunas iguais quando o número não bate). */
  weights?: number[];
  fontSize?: number;
}): Uint8Array {
  const weights =
    params.weights ?? (params.headers.length === COL_WEIGHTS.length ? COL_WEIGHTS : params.headers.map(() => 1));
  const W = 842;
  const H = 595;
  const margin = 24;
  const usable = W - margin * 2;
  const total = weights.reduce((a, b) => a + b, 0);
  const widths = weights.map((w) => (w / total) * usable);
  const xs = widths.map((_, i) => margin + widths.slice(0, i).reduce((a, b) => a + b, 0));
  const fontSize = params.fontSize ?? 5.6;
  const lineH = 9;
  const maxChars = widths.map((w) => Math.max(3, Math.floor(w / (fontSize * 0.5))));
  const cut = (v: string, i: number) => (v.length > maxChars[i]! ? v.slice(0, maxChars[i]! - 1) + "." : v);

  const rowsPerPage = Math.floor((H - 90) / lineH);
  const pages: string[][][] = [];
  for (let i = 0; i < params.rows.length; i += rowsPerPage) pages.push(params.rows.slice(i, i + rowsPerPage));
  if (!pages.length) pages.push([]);

  const streams = pages.map((pageRows, pi) => {
    const ops: string[] = [];
    ops.push(`BT /F2 12 Tf ${margin} ${H - 32} Td (${pdfText(params.title)}) Tj ET`);
    ops.push(`BT /F1 7 Tf ${margin} ${H - 44} Td (${pdfText(`${params.subtitle}  |  ${pi + 1}/${pages.length}`)}) Tj ET`);
    let y = H - 62;
    params.headers.forEach((h, i) => ops.push(`BT /F2 ${fontSize} Tf ${xs[i]!.toFixed(1)} ${y} Td (${pdfText(cut(h, i))}) Tj ET`));
    ops.push(`${margin} ${y - 3} m ${W - margin} ${y - 3} l 0.4 w S`);
    for (const r of pageRows) {
      y -= lineH;
      r.forEach((v, i) => ops.push(`BT /F1 ${fontSize} Tf ${xs[i]!.toFixed(1)} ${y} Td (${pdfText(cut(v, i))}) Tj ET`));
    }
    return ops.join("\n");
  });

  // Objetos numerados em sequência: 1 catálogo, 2 páginas, 3 F1, 4 F2, depois (conteúdo, página) por página.
  const objs: string[] = [];
  const pageIds = pages.map((_, i) => 5 + i * 2 + 1);
  objs.push("<< /Type /Catalog /Pages 2 0 R >>");
  objs.push(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`);
  objs.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  objs.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  streams.forEach((stream, i) => {
    const contentId = 5 + i * 2;
    objs.push(`<< /Length ${Buffer.byteLength(stream, "latin1")} >>stream\n${stream}\nendstream`);
    objs.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${contentId} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>`
    );
  });

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) pdf += `${String(off).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(pdf, "latin1"));
}

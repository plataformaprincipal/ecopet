import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import { buildXlsx, type WorkbookSheet } from "@/lib/ai-commerce/workbook";
import type { OfferDoc } from "./doc";

const GREEN = rgb(0.067, 0.4, 0.22);
const LIGHT = rgb(0.93, 0.96, 0.94);
const INK = rgb(0.1, 0.13, 0.11);
const MUTED = rgb(0.4, 0.45, 0.42);
const LINE = rgb(0.82, 0.87, 0.84);
const SERIES = [GREEN, rgb(0.85, 0.55, 0.1), rgb(0.15, 0.4, 0.7), rgb(0.55, 0.25, 0.6)];

/** Fontes padrão do PDF só têm Latin-1: troca o que não existe e descarta emoji. */
export function latin(text: string): string {
  return String(text ?? "")
    .normalize("NFC")
    .replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2012-\u2015\u2212]/g, "-")
    .replace(/[\u2022\u25cf]/g, "-").replace(/\u2026/g, "...").replace(/\u2192/g, "->")
    .replace(/\u2265/g, ">=").replace(/\u2264/g, "<=").replace(/[\u00a0\t\r\n]+/g, " ")
    // eslint-disable-next-line no-control-regex
    .replace(/[^\x20-\x7e\xa1-\xff]/g, "");
}

export type PdfImageInput = { bytes: Uint8Array; mimeType: string; caption?: string };
export type PdfMeta = { reference: string; createdAt: Date; owner?: string; pet?: string; disclaimer: string; landscape?: boolean };

class Writer {
  page!: PDFPage;
  y = 0;
  readonly w: number;
  readonly h: number;
  readonly m = 48;
  constructor(readonly pdf: PDFDocument, readonly font: PDFFont, readonly bold: PDFFont, readonly meta: PdfMeta) {
    [this.w, this.h] = meta.landscape ? [841.89, 595.28] : [595.28, 841.89];
    this.newPage();
  }
  get width() { return this.w - this.m * 2; }
  newPage() {
    this.page = this.pdf.addPage([this.w, this.h]);
    this.page.drawRectangle({ x: 0, y: this.h - 30, width: this.w, height: 30, color: GREEN });
    this.page.drawText("EccoPet", { x: this.m, y: this.h - 20, size: 11, font: this.bold, color: rgb(1, 1, 1) });
    this.y = this.h - 58;
  }
  need(height: number) { if (this.y - height < 60) this.newPage(); }
  wrap(text: string, font: PDFFont, size: number, width: number): string[] {
    const out: string[] = [];
    let line = "";
    for (const word of latin(text).split(/\s+/).filter(Boolean)) {
      let w = word;
      // Palavra maior que a linha (URL): quebra por caractere.
      while (font.widthOfTextAtSize(w, size) > width) {
        let n = w.length;
        while (n > 1 && font.widthOfTextAtSize(w.slice(0, n), size) > width) n--;
        if (line) { out.push(line); line = ""; }
        out.push(w.slice(0, n));
        w = w.slice(n);
      }
      const next = line ? `${line} ${w}` : w;
      if (font.widthOfTextAtSize(next, size) > width) { out.push(line); line = w; } else line = next;
    }
    if (line) out.push(line);
    return out;
  }
  text(text: string, o: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb>; indent?: number; gap?: number } = {}) {
    const size = o.size ?? 11;
    const font = o.bold ? this.bold : this.font;
    const indent = o.indent ?? 0;
    for (const line of this.wrap(text, font, size, this.width - indent)) {
      this.need(size * 1.4);
      this.y -= size * 1.4;
      this.page.drawText(line, { x: this.m + indent, y: this.y, size, font, color: o.color ?? INK });
    }
    this.y -= o.gap ?? 4;
  }
  heading(text: string) {
    this.need(60);
    this.y -= 10;
    this.text(text, { size: 14, bold: true, color: GREEN, gap: 4 });
  }
  bullets(items: string[]) {
    for (const item of items) {
      this.need(16);
      const y = this.y - 15.4;
      this.page.drawCircle({ x: this.m + 5, y: y + 4, size: 1.8, color: GREEN });
      this.text(item, { indent: 14, gap: 2 });
    }
    this.y -= 4;
  }
  table(title: string, columns: string[], rows: string[][]) {
    if (title) { this.need(70); this.y -= 6; this.text(title, { size: 12, bold: true }); }
    const size = columns.length > 6 ? 8 : 9;
    const pad = 4;
    // Largura por conteúdo, com mínimo para não espremer coluna curta.
    const weight = columns.map((c, i) => Math.min(40, Math.max(latin(c).length, ...rows.slice(0, 40).map((r) => latin(r[i] ?? "").length), 6)));
    const total = weight.reduce((a, b) => a + b, 0);
    const min = Math.min(52, this.width / columns.length);
    const free = this.width - min * columns.length;
    const widths = weight.map((x) => min + (free * x) / total);
    const row = (cells: string[], head: boolean) => {
      const font = head ? this.bold : this.font;
      const lines = cells.map((c, i) => this.wrap(c, font, size, widths[i]! - pad * 2));
      const maxLines = Math.max(1, ...lines.map((l) => l.length));
      const fit = Math.floor((this.h - 160) / (size * 1.35));
      const height = Math.min(maxLines, fit) * size * 1.35 + pad * 2;
      if (this.y - height < 60) { this.newPage(); if (!head) row(columns, true); }
      if (head) this.page.drawRectangle({ x: this.m, y: this.y - height, width: this.width, height, color: LIGHT });
      let x = this.m;
      lines.forEach((cell, i) => {
        cell.slice(0, fit).forEach((l, k) => this.page.drawText(l, { x: x + pad, y: this.y - pad - size - k * size * 1.35 + 1, size, font, color: INK }));
        x += widths[i]!;
      });
      this.y -= height;
      this.page.drawLine({ start: { x: this.m, y: this.y }, end: { x: this.m + this.width, y: this.y }, thickness: 0.5, color: LINE });
    };
    row(columns, true);
    for (const r of rows) row(columns.map((_, i) => r[i] ?? ""), false);
    this.y -= 12;
  }
  chart(c: OfferDoc["charts"][number]) {
    this.need(230);
    this.y -= 6;
    this.text(`${c.title}${c.unit ? ` (${c.unit})` : ""}`, { size: 12, bold: true });
    const left = this.m + 44, w = this.width - 54, h = 140, base = this.y - h - 4;
    const all = c.series.flatMap((s) => s.values);
    const rawMax = Math.max(0, ...all), rawMin = Math.min(0, ...all);
    const step = niceStep((rawMax - rawMin) / 4 || 1);
    const max = Math.ceil(rawMax / step) * step || step, min = Math.floor(rawMin / step) * step;
    const py = (v: number) => base + ((v - min) / (max - min)) * h;
    for (let v = min; v <= max + step / 1000; v += step) {
      const label = latin(Number(v.toFixed(6)).toLocaleString("pt-BR"));
      this.page.drawLine({ start: { x: left, y: py(v) }, end: { x: left + w, y: py(v) }, thickness: 0.5, color: LINE });
      this.page.drawText(label, { x: left - 6 - this.font.widthOfTextAtSize(label, 8), y: py(v) - 3, size: 8, font: this.font, color: MUTED });
    }
    const slot = w / c.labels.length;
    const every = Math.ceil(c.labels.length / Math.floor(w / 55));
    c.labels.forEach((l, i) => {
      if (i % every) return;
      let t = latin(l);
      while (t.length > 1 && this.font.widthOfTextAtSize(t, 8) > slot * every - 4) t = t.slice(0, -1);
      this.page.drawText(t, { x: left + slot * (i + 0.5) - this.font.widthOfTextAtSize(t, 8) / 2, y: base - 12, size: 8, font: this.font, color: MUTED });
    });
    c.series.forEach((s, k) => {
      const color = SERIES[k % SERIES.length]!;
      const bw = Math.min(40, (slot * 0.7) / c.series.length);
      s.values.forEach((v, i) => {
        const cx = left + slot * (i + 0.5);
        if (c.kind === "bar") {
          const y0 = py(Math.min(0, v)), y1 = py(Math.max(0, v));
          this.page.drawRectangle({ x: cx - (bw * c.series.length) / 2 + bw * k, y: y0, width: bw - 1, height: Math.max(0.5, y1 - y0), color });
        } else {
          this.page.drawCircle({ x: cx, y: py(v), size: 2.4, color });
          if (i > 0) this.page.drawLine({ start: { x: cx - slot, y: py(s.values[i - 1]!) }, end: { x: cx, y: py(v) }, thickness: 1.6, color });
        }
      });
    });
    this.y = base - 18;
    if (c.series.length > 1) {
      let x = left;
      c.series.forEach((s, k) => {
        const t = latin(s.name).slice(0, 40);
        this.page.drawRectangle({ x, y: this.y - 8, width: 8, height: 8, color: SERIES[k % SERIES.length]! });
        this.page.drawText(t, { x: x + 12, y: this.y - 8, size: 8, font: this.font, color: INK });
        x += 24 + this.font.widthOfTextAtSize(t, 8);
      });
      this.y -= 14;
    }
    this.y -= 10;
  }
  /** Fluxograma vertical: caixas numeradas; desvios de decisão indicam o número da etapa. */
  flow(steps: OfferDoc["flow"]) {
    this.heading("Fluxograma");
    const num = new Map(steps.map((s, i) => [s.id, i + 1]));
    const bw = Math.min(360, this.width), x = this.m + (this.width - bw) / 2;
    steps.forEach((s, i) => {
      const lines = this.wrap(`${i + 1}. ${s.label}`, this.bold, 10, bw - 28);
      const following = steps[i + 1]?.id;
      const jumps = s.next.filter((n) => s.kind === "decision" || n.to !== following);
      const notes = jumps.flatMap((n) => this.wrap(`${n.when ? `${n.when}: ` : ""}vai para a etapa ${num.get(n.to)}`, this.font, 9, bw - 28));
      const height = lines.length * 14 + notes.length * 12 + 18;
      this.need(height + 24);
      const top = this.y;
      this.page.drawRectangle({ x, y: top - height, width: bw, height, color: s.kind === "decision" ? rgb(1, 0.96, 0.86) : LIGHT, borderColor: s.kind === "decision" ? SERIES[1]! : GREEN, borderWidth: 1 });
      lines.forEach((l, k) => this.page.drawText(l, { x: x + 14, y: top - 18 - k * 14, size: 10, font: this.bold, color: INK }));
      notes.forEach((l, k) => this.page.drawText(l, { x: x + 14, y: top - 18 - lines.length * 14 - k * 12, size: 9, font: this.font, color: MUTED }));
      this.y = top - height;
      if (following && s.next.some((n) => n.to === following)) {
        const cx = x + bw / 2;
        this.page.drawLine({ start: { x: cx, y: this.y }, end: { x: cx, y: this.y - 16 }, thickness: 1.2, color: GREEN });
        this.page.drawSvgPath("M -4 0 L 4 0 L 0 6 Z", { x: cx, y: this.y - 12, color: GREEN });
      }
      this.y -= 20;
    });
  }
  image(img: PDFImage, caption?: string) {
    const scale = Math.min(this.width / img.width, (this.h - 190) / img.height, 1.5);
    const w = img.width * scale, h = img.height * scale;
    this.need(h + 24);
    this.page.drawImage(img, { x: this.m + (this.width - w) / 2, y: this.y - h, width: w, height: h });
    this.y -= h + 6;
    if (caption) this.text(caption, { size: 9, color: MUTED });
    this.y -= 8;
  }
  finish() {
    const pages = this.pdf.getPages();
    const foot = latin(this.meta.disclaimer);
    pages.forEach((p, i) => {
      const lines = this.wrap(foot, this.font, 7.5, this.width - 60).slice(0, 2);
      lines.forEach((l, k) => p.drawText(l, { x: this.m, y: 34 - k * 10, size: 7.5, font: this.font, color: MUTED }));
      const n = `${i + 1}/${pages.length}`;
      p.drawText(n, { x: this.w - this.m - this.font.widthOfTextAtSize(n, 8), y: 34, size: 8, font: this.font, color: MUTED });
    });
  }
}

function niceStep(raw: number): number {
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag;
}

async function embed(pdf: PDFDocument, img: PdfImageInput): Promise<PDFImage | null> {
  try {
    return img.mimeType === "image/png" ? await pdf.embedPng(img.bytes) : img.mimeType === "image/jpeg" ? await pdf.embedJpg(img.bytes) : null;
  } catch {
    return null;
  }
}

export async function renderPdf(doc: OfferDoc, meta: PdfMeta, images: PdfImageInput[] = []): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(latin(doc.title));
  pdf.setProducer("EccoPet");
  pdf.setCreator("EccoPet");
  const w = new Writer(pdf, await pdf.embedFont(StandardFonts.Helvetica), await pdf.embedFont(StandardFonts.HelveticaBold), meta);
  w.text(doc.title, { size: 20, bold: true, gap: 4 });
  const when = meta.createdAt.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
  w.text([meta.pet && `Pet: ${meta.pet}`, meta.owner && `Responsável: ${meta.owner}`, when, `Ref. ${meta.reference}`].filter(Boolean).join("  |  "), { size: 9, color: MUTED, gap: 8 });
  w.text(doc.summary, { gap: 8 });
  if (doc.alerts.length) { w.heading("Atenção"); w.bullets(doc.alerts); }
  doc.sections.forEach((s, i) => {
    if (meta.landscape && i > 0) w.newPage();
    w.heading(s.heading);
    s.paragraphs.forEach((x) => w.text(x, { gap: 6 }));
    if (s.bullets.length) w.bullets(s.bullets);
  });
  if (doc.flow.length) w.flow(doc.flow);
  doc.charts.forEach((c) => w.chart(c));
  doc.tables.forEach((t) => w.table(t.title, t.columns, t.rows));
  for (const img of images) {
    const e = await embed(pdf, img);
    if (e) w.image(e, img.caption);
  }
  if (doc.missingData.length) { w.heading("Dados que faltaram"); w.bullets(doc.missingData); }
  if (doc.limitations.length) { w.heading("Limitações"); w.bullets(doc.limitations); }
  if (doc.sources.length) { w.heading("Fontes"); w.bullets(doc.sources.map((s) => `${s.title} (${s.url})${s.consultedAt ? `, consultado em ${s.consultedAt}` : ""}`)); }
  w.finish();
  return pdf.save();
}

/** Anexa PDFs do cliente ao fim do dossiê. Arquivo protegido ou corrompido é ignorado. */
export async function appendPdfs(base: Uint8Array, attachments: Uint8Array[]): Promise<Uint8Array> {
  if (!attachments.length) return base;
  const out = await PDFDocument.load(base);
  for (const bytes of attachments) {
    try {
      const src = await PDFDocument.load(bytes);
      for (const page of await out.copyPages(src, src.getPageIndices())) out.addPage(page);
    } catch {
      continue;
    }
  }
  return out.save();
}

export function renderXlsx(doc: OfferDoc, extra: WorkbookSheet[] = []): Uint8Array {
  const num = (s: string) => (/^-?\d+([.,]\d+)?$/.test(s.trim()) ? Number(s.trim().replace(",", ".")) : s);
  const sheets: WorkbookSheet[] = [
    ...extra,
    ...doc.tables.map((t) => ({ name: t.title || "Tabela", headers: t.columns, rows: t.rows.map((r) => r.map(num)) })),
    ...doc.charts.map((c) => ({ name: c.title || "Gráfico", headers: ["", ...c.series.map((s) => s.name)], rows: c.labels.map((l, i) => [l, ...c.series.map((s) => s.values[i] ?? null)]) })),
    { name: "Resumo", headers: [doc.title], rows: [[doc.summary], ...doc.sections.flatMap((s) => [[s.heading], ...s.paragraphs.map((p) => [p]), ...s.bullets.map((b) => [`- ${b}`])]), ...doc.limitations.map((l) => [`Limitação: ${l}`])] },
  ];
  if (doc.sources.length) sheets.push({ name: "Fontes", headers: ["Fonte", "Link", "Consulta"], rows: doc.sources.map((s) => [s.title, s.url, s.consultedAt]) });
  return buildXlsx(sheets);
}

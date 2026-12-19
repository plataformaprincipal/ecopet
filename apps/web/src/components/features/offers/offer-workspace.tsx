"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { OfferDoc } from "@/lib/offers/doc";
import type { OfferSpec } from "@/lib/offers/specs";
import { ApiKeysPanel, CoursePanel, ScheduledPostsPanel } from "./offer-tools";
import { statusVariant } from "./my-offers";
import { api, Field, inputClass, Notice, useTk } from "./shared";

type FileRow = { id: string; role: "INPUT" | "OUTPUT"; name: string; mimeType: string; sizeBytes: number };
type Placement = { id: string; slot: string; status: string; title: string; startsAt: string | null; endsAt: string | null; impressions: number; clicks: number };
type Detail = {
  id: string; sku: string; name: string; deliver: string; kind: string; status: string; source: string; startsAt: string | null; endsAt: string | null; deliveredAt: string | null;
  error: string | null; petName: string | null; input: Record<string, string | number> | null; output: OfferDoc | null; teamNote: string | null; spec: OfferSpec | null; files: FileRow[]; placements: Placement[];
};
const WORKING = new Set(["QUEUED", "PROCESSING"]);
const MAX_BYTES = 4 * 1024 * 1024;

export function OfferWorkspace({ id }: { id: string }) {
  const { tk, day, err } = useTk();
  const [d, setD] = useState<Detail | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const url = `/api/offers/mine/${id}`;

  const load = useCallback(async (reset = false) => {
    const r = await api<Detail>(url);
    if (!r.ok) { setMsg(err(r)); return; }
    setD(r.data);
    if (reset) setForm(Object.fromEntries(Object.entries(r.data.input ?? {}).map(([k, v]) => [k, String(v)])));
  }, [url, err]);
  useEffect(() => { void load(true); }, [load]);

  const working = d ? WORKING.has(d.status) : false;
  useEffect(() => {
    if (!working) return;
    let n = 0;
    // A cada ~1 min tenta retomar: só tem efeito se a execução anterior travou.
    const t = setInterval(() => { n++; if (n % 12 === 0) void api(url, { method: "PATCH" }); void load(); }, 5000);
    return () => clearInterval(t);
  }, [working, load, url]);

  if (!d) return msg ? <Notice tone="error">{msg}</Notice> : <p className="text-sm text-muted-foreground">{tk("offers.loading")}</p>;
  const spec = d.spec;
  const live = d.status === "ACTIVE" && (!d.startsAt || new Date(d.startsAt) <= new Date());
  const monthlyDoc = d.kind === "DATA_DOC" && live;
  const editable = d.status === "AWAITING_INPUT" || d.status === "FAILED" || (live && (d.kind === "PAGE" || (d.kind === "PERK" && Boolean(spec?.fields.length)) || monthlyDoc));
  const inputs = d.files.filter((f) => f.role === "INPUT");
  const outputs = d.files.filter((f) => f.role === "OUTPUT");
  const ready = Boolean(d.deliveredAt) && ["DELIVERED", "ACTIVE", "EXPIRED"].includes(d.status);

  async function upload(files: FileList | null) {
    setMsg("");
    setBusy(true);
    for (const file of Array.from(files ?? [])) {
      if (file.size > MAX_BYTES) { setMsg(tk("offers.form.tooLarge")); break; }
      const body = new FormData();
      body.set("file", file);
      const r = await api(`${url}/files`, { body });
      if (!r.ok) { setMsg(err(r)); break; }
    }
    setBusy(false);
    void load();
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setBusy(true);
    const r = await api(url, { body: { input: form } });
    setBusy(false);
    if (!r.ok) setMsg(err(r));
    void load();
  }

  return (
    // grid-cols-1 = minmax(0,1fr): tabela larga rola dentro do cartão em vez de alargar a página no celular.
    <div className="grid grid-cols-1 gap-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-bold">{d.name}</h1>
          <Badge variant={statusVariant(d.status)}>{tk(`offers.status.${d.status}`)}</Badge>
        </div>
        <p className="text-sm text-muted-foreground">{d.deliver}</p>
        <p className="text-xs text-muted-foreground">{[d.petName && `${tk("offers.pet")}: ${d.petName}`, d.endsAt && tk("offers.mine.until", { date: day(d.endsAt) })].filter(Boolean).join(" · ")}</p>
      </div>
      {msg && <Notice tone="error">{msg}</Notice>}
      {d.error && <Notice tone="error">{d.error}</Notice>}
      {working && <Notice>{tk("offers.work.running")}</Notice>}
      {d.status === "AWAITING_REVIEW" && <Notice>{tk("offers.work.review")}</Notice>}
      {d.status === "AWAITING_TEAM" && <Notice>{tk("offers.work.team")}</Notice>}
      {d.teamNote && <Card className="whitespace-pre-wrap p-4 text-sm">{d.teamNote}</Card>}

      {ready && (d.output?.title || outputs.length > 0 || spec?.formats.includes("QR")) && (
        <Card className="grid grid-cols-1 gap-4 p-5">
          <div className="flex flex-wrap gap-2">
            {d.output?.title && spec?.formats.includes("PDF") && <Button asChild><a href={`${url}/download?format=pdf`}>{tk("offers.work.downloadPdf")}</a></Button>}
            {d.output?.title && spec?.formats.includes("XLSX") && <Button asChild variant="outline"><a href={`${url}/download?format=xlsx`}>{tk("offers.work.downloadXlsx")}</a></Button>}
            {spec?.formats.includes("QR") && <Button asChild><a href={`${url}/download?format=qr`}>{tk("offers.work.downloadQr")}</a></Button>}
            {(d.kind === "PAGE" || spec?.formats.includes("QR")) && live && <Button asChild variant="outline"><Link href={`/pagina/${d.id}`}>{tk("offers.work.openPage")}</Link></Button>}
          </div>
          {outputs.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {outputs.map((f) => f.mimeType.startsWith("image/") ? (
                <a key={f.id} href={`/api/offers/media/${f.id}`} download={f.name} className="block overflow-hidden rounded-[var(--radius-sm)] border border-border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/offers/media/${f.id}`} alt={f.name} className="w-full" />
                </a>
              ) : <a key={f.id} href={`/api/offers/media/${f.id}`} className="text-sm text-ecopet-green underline">{f.name}</a>)}
            </div>
          )}
          {d.output?.title && d.kind !== "PAGE" && <DocPreview doc={d.output} />}
        </Card>
      )}

      {d.placements.length > 0 && (
        <Card className="overflow-x-auto p-5">
          <h2 className="mb-2 font-semibold">{tk("offers.ads.report")}</h2>
          <table className="w-full min-w-[480px] text-sm">
            <thead className="text-left text-xs text-muted-foreground"><tr>{["slot", "status", "period", "impressions", "clicks"].map((c) => <th key={c} className="py-1 pr-3">{tk(`offers.ads.${c}`)}</th>)}</tr></thead>
            <tbody>{d.placements.map((p) => (
              <tr key={p.id} className="border-t border-border"><td className="py-2 pr-3">{tk(`offers.slot.${p.slot}`)}</td><td className="pr-3">{tk(`offers.placement.${p.status}`)}</td><td className="pr-3">{p.startsAt ? `${day(p.startsAt)} – ${day(p.endsAt)}` : "—"}</td><td className="pr-3">{p.impressions}</td><td>{p.clicks}</td></tr>
            ))}</tbody>
          </table>
          <p className="mt-2 text-xs text-muted-foreground">{tk("offers.ads.method")}</p>
        </Card>
      )}

      {spec && editable && (
        <form onSubmit={submit} className="space-y-4 rounded-[var(--radius-md)] border border-border p-5">
          <h2 className="font-semibold">{tk(monthlyDoc ? "offers.form.generate" : "offers.form.title")}</h2>
          {spec.fields.map((f) => (
            <Field key={f.id} label={`${tk(`offers.field.${f.id}`)}${f.required ? " *" : ""}`}>
              {f.type === "textarea" ? (
                <Textarea rows={4} required={f.required} maxLength={8000} value={form[f.id] ?? ""} onChange={(e) => setForm({ ...form, [f.id]: e.target.value })} />
              ) : f.type === "select" ? (
                <select className={inputClass} required={f.required} value={form[f.id] ?? ""} onChange={(e) => setForm({ ...form, [f.id]: e.target.value })}>
                  <option value="">{tk("offers.form.choose")}</option>
                  {f.options?.map((o) => <option key={o} value={o}>{/^[A-Z]{2}$/.test(o) ? o : tk(`offers.option.${o}`)}</option>)}
                </select>
              ) : (
                <Input type={f.type === "number" ? "number" : "text"} step="any" min={f.min} max={f.max} maxLength={200} required={f.required} value={form[f.id] ?? ""} onChange={(e) => setForm({ ...form, [f.id]: e.target.value })} placeholder={f.id === "linkUrl" ? "https://" : undefined} />
              )}
            </Field>
          ))}
          {spec.maxFiles > 0 && (
            <div className="space-y-2 text-sm">
              <p className="font-medium">{tk("offers.form.files", { min: String(spec.minFiles), max: String(spec.maxFiles) })}</p>
              <ul className="space-y-1">{inputs.map((f) => (
                <li key={f.id} className="flex items-center justify-between gap-2 rounded border border-border px-3 py-2"><span className="truncate">{f.name}</span>
                  <button type="button" className="min-h-[36px] text-xs text-ep-danger underline" onClick={async () => { await api(`${url}/files`, { method: "DELETE", body: { fileId: f.id } }); void load(); }}>{tk("offers.form.remove")}</button></li>
              ))}</ul>
              {inputs.length < spec.maxFiles && <input type="file" multiple accept="image/jpeg,image/png,application/pdf" aria-label={tk("offers.form.addFile")} disabled={busy} onChange={(e) => { void upload(e.target.files); e.target.value = ""; }} />}
            </div>
          )}
          <Button type="submit" disabled={busy || inputs.length < spec.minFiles}>{tk(busy ? "offers.processing" : monthlyDoc ? "offers.form.generateNow" : "offers.form.send")}</Button>
        </form>
      )}

      {live && d.kind === "COURSE" && <CoursePanel />}
      {live && (d.kind === "API_PLAN" || d.kind === "PLAN") && <ApiKeysPanel hideWhenEmpty={d.kind === "PLAN"} />}
      {live && d.sku === "SOC-06" && <ScheduledPostsPanel />}
    </div>
  );
}

function DocPreview({ doc }: { doc: OfferDoc }) {
  const { tk } = useTk();
  return (
    <article className="grid grid-cols-1 gap-4 text-sm">
      <h2 className="font-display text-xl font-bold">{doc.title}</h2>
      <p>{doc.summary}</p>
      {doc.alerts?.length > 0 && <Notice tone="error">{doc.alerts.join(" ")}</Notice>}
      {doc.sections?.map((s, i) => (
        <section key={i} className="space-y-2"><h3 className="font-semibold">{s.heading}</h3>{s.paragraphs.map((p, k) => <p key={k}>{p}</p>)}{s.bullets.length > 0 && <ul className="list-disc space-y-1 pl-5">{s.bullets.map((b, k) => <li key={k}>{b}</li>)}</ul>}</section>
      ))}
      {doc.tables?.map((t, i) => (
        <div key={i} className="overflow-x-auto"><h3 className="mb-1 font-semibold">{t.title}</h3>
          <table className="w-full min-w-[480px] text-xs"><thead><tr>{t.columns.map((c, k) => <th key={k} className="border-b border-border px-2 py-1 text-left">{c}</th>)}</tr></thead><tbody>{t.rows.slice(0, 50).map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j} className="border-b border-border px-2 py-1 align-top">{c}</td>)}</tr>)}</tbody></table></div>
      ))}
      {doc.sources?.length > 0 && <section><h3 className="font-semibold">{tk("offers.work.sources")}</h3><ul className="list-disc space-y-1 pl-5">{doc.sources.map((s, i) => <li key={i}><a className="break-words text-ecopet-green underline" href={s.url} target="_blank" rel="noopener noreferrer nofollow">{s.title}</a></li>)}</ul></section>}
      {doc.limitations?.length > 0 && <section><h3 className="font-semibold">{tk("offers.work.limitations")}</h3><ul className="list-disc space-y-1 pl-5 text-muted-foreground">{doc.limitations.map((l, i) => <li key={i}>{l}</li>)}</ul></section>}
    </article>
  );
}

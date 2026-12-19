"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { statusVariant } from "@/components/features/offers/my-offers";
import { api, Field, Notice, useTk } from "@/components/features/offers/shared";
import { AdminPageHeader } from "../ui/admin-page-header";

type Item = {
  id: string; sku: string; name: string; status: string; kind: string; createdAt: string; orderId: string | null; input: Record<string, string | number> | null; adminNote: string | null; error: string | null;
  user: { name: string; email: string }; placements: Array<{ id: string; slot: string; title: string; body: string | null; linkUrl: string; imageUrl: string | null }>; files: Array<{ id: string; role: string; name: string; mimeType: string }>;
};

export function AdminOfferQueue() {
  const { tk, day, err } = useTk();
  const [queue, setQueue] = useState<Item[] | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    const r = await api<{ queue: Item[] }>("/api/admin/ofertas");
    if (r.ok) setQueue(r.data.queue); else setMsg({ ok: false, text: err(r) });
  }, [err]);
  useEffect(() => { void load(); }, [load]);

  async function act(id: string, action: string) {
    setBusy(id);
    const r = await api("/api/admin/ofertas", { body: { purchaseId: id, action, note: notes[id] ?? "" } });
    setBusy("");
    setMsg(r.ok ? { ok: true, text: tk("offers.admin.queue.done") } : { ok: false, text: err(r) });
    void load();
  }
  async function attach(id: string, file: File | undefined) {
    if (!file) return;
    const body = new FormData();
    body.set("purchaseId", id);
    body.set("file", file);
    const r = await api("/api/admin/ofertas/files", { body });
    if (!r.ok) setMsg({ ok: false, text: err(r) });
    void load();
  }
  return (
    <div>
      <AdminPageHeader title={tk("offers.admin.queue.title")} description={tk("offers.admin.queue.description")} breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: tk("offers.admin.queue.title") }]} />
      <div className="space-y-4 p-4 sm:p-6">
        {msg && <Notice tone={msg.ok ? "success" : "error"}>{msg.text}</Notice>}
        {queue?.length === 0 && <Card className="p-6 text-sm text-muted-foreground">{tk("offers.admin.queue.empty")}</Card>}
        {queue?.map((q) => (
          <Card key={q.id} className="space-y-3 p-5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><h2 className="font-semibold">{q.name}</h2><p className="text-xs text-muted-foreground">{q.user.name} · {q.user.email} · {day(q.createdAt)}</p></div>
              <Badge variant={statusVariant(q.status)}>{tk(`offers.status.${q.status}`)}</Badge>
            </div>
            {q.placements.filter((_, i) => i === 0).map((p) => (
              <div key={p.id} className="flex gap-3 rounded border border-border p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.imageUrl && <img src={p.imageUrl} alt="" className="h-24 w-24 rounded object-cover" />}
                <div><p className="font-medium">{p.title}</p><p>{p.body}</p><a className="break-all text-ecopet-green underline" href={p.linkUrl} target="_blank" rel="noopener noreferrer">{p.linkUrl}</a></div>
              </div>
            ))}
            {q.input && q.kind !== "PLACEMENT" && <dl className="space-y-1">{Object.entries(q.input).map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{tk(`offers.field.${k}`)}</dt><dd className="whitespace-pre-wrap">{String(v)}</dd></div>)}</dl>}
            {q.files.length > 0 && <ul>{q.files.map((f) => <li key={f.id}><a className="text-ecopet-green underline" href={`/api/offers/media/${f.id}`}>{f.name}</a></li>)}</ul>}
            {(q.error || q.adminNote) && <p className="text-xs text-muted-foreground">{[q.error, q.adminNote].filter(Boolean).join(" · ")}</p>}
            {(q.status === "AWAITING_REVIEW" || q.status === "AWAITING_TEAM") && (
              <>
                <Field label={tk(q.status === "AWAITING_REVIEW" ? "offers.admin.queue.reviewNote" : "offers.admin.queue.teamNote")}><Textarea rows={3} value={notes[q.id] ?? ""} onChange={(e) => setNotes({ ...notes, [q.id]: e.target.value })} /></Field>
                <div className="flex flex-wrap items-center gap-2">
                  {q.status === "AWAITING_REVIEW" ? (
                    <><Button size="sm" disabled={busy === q.id} onClick={() => void act(q.id, "approve")}>{tk("offers.admin.queue.approve")}</Button><Button size="sm" variant="outline" disabled={busy === q.id} onClick={() => void act(q.id, "reject")}>{tk("offers.admin.queue.reject")}</Button></>
                  ) : (
                    <><input type="file" aria-label={tk("offers.form.addFile")} onChange={(e) => { void attach(q.id, e.target.files?.[0]); e.target.value = ""; }} /><Button size="sm" variant="outline" disabled={busy === q.id} onClick={() => void act(q.id, "note")}>{tk("offers.admin.queue.sendNote")}</Button><Button size="sm" disabled={busy === q.id} onClick={() => void act(q.id, "deliver")}>{tk("offers.admin.queue.deliver")}</Button></>
                  )}
                  {q.orderId && <a className="text-xs underline" href="/admin/financeiro/estornos">{tk("offers.admin.queue.refund")}</a>}
                </div>
              </>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}

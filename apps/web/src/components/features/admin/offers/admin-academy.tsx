"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { commercialOffer } from "@/lib/monetization/commercial-table";
import { api, Field, inputClass, Notice, useTk } from "@/components/features/offers/shared";
import { AdminPageHeader } from "../ui/admin-page-header";

type Lesson = { title: string; body: string; videoUrl?: string; question?: string; answer?: string };
type Content = { id?: string; sku: string; title: string; summary: string; lessons: Lesson[]; published: boolean };
const SKUS = ["ACD-01", "ACD-02", "ACD-03", "ACD-04", "ACD-05", "ACD-06", "ACD-07"];
const NEW: Content = { sku: "ACD-01", title: "", summary: "", lessons: [{ title: "", body: "" }], published: false };

export function AdminAcademy() {
  const { tk, err } = useTk();
  const [rows, setRows] = useState<Content[]>([]);
  const [form, setForm] = useState<Content | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const load = useCallback(async () => { const r = await api<{ contents: Content[] }>("/api/admin/academy"); if (r.ok) setRows(r.data.contents); else setMsg({ ok: false, text: err(r) }); }, [err]);
  useEffect(() => { void load(); }, [load]);
  const patch = (i: number, l: Partial<Lesson>) => form && setForm({ ...form, lessons: form.lessons.map((x, k) => (k === i ? { ...x, ...l } : x)) });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    const { id, sku, title, summary, published } = form;
    const lessons = form.lessons.map((l) => Object.fromEntries(Object.entries(l).filter(([, v]) => v)) as Lesson).map((l) => ({ ...l, body: l.body ?? "" }));
    const r = await api("/api/admin/academy", { body: { ...(id ? { id } : {}), sku, title, summary, published, lessons } });
    setMsg(r.ok ? { ok: true, text: tk("offers.admin.academy.saved") } : { ok: false, text: err(r) });
    if (r.ok) { setForm(null); void load(); }
  }
  return (
    <div>
      <AdminPageHeader title={tk("offers.admin.academy.title")} description={tk("offers.admin.academy.description")} breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: tk("offers.admin.academy.title") }]}>
        {!form && <Button size="sm" onClick={() => setForm(NEW)}>{tk("offers.admin.academy.add")}</Button>}
      </AdminPageHeader>
      <div className="space-y-4 p-4 sm:p-6">
        {msg && <Notice tone={msg.ok ? "success" : "error"}>{msg.text}</Notice>}
        {form ? (
          <form onSubmit={save} className="space-y-4">
            <Card className="space-y-4 p-5">
              <Field label={tk("offers.admin.academy.offer")}><select className={inputClass} value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })}>{SKUS.map((s) => <option key={s} value={s}>{commercialOffer(s)?.offer}</option>)}</select></Field>
              <Field label={tk("offers.field.title")}><Input required minLength={3} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
              <Field label={tk("offers.admin.academy.summary")}><Textarea required minLength={10} rows={2} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} /></Field>
            </Card>
            {form.lessons.map((l, i) => (
              <Card key={i} className="space-y-3 p-5">
                <div className="flex items-center justify-between"><h3 className="font-semibold">{tk("offers.admin.academy.lesson", { n: String(i + 1) })}</h3>{form.lessons.length > 1 && <button type="button" className="text-xs text-ep-danger underline" onClick={() => setForm({ ...form, lessons: form.lessons.filter((_, k) => k !== i) })}>{tk("offers.form.remove")}</button>}</div>
                <Field label={tk("offers.field.title")}><Input required minLength={2} value={l.title} onChange={(e) => patch(i, { title: e.target.value })} /></Field>
                <Field label={tk("offers.admin.academy.body")}><Textarea rows={8} value={l.body} onChange={(e) => patch(i, { body: e.target.value })} /></Field>
                <Field label={tk("offers.admin.academy.video")}><Input value={l.videoUrl ?? ""} placeholder="https://" onChange={(e) => patch(i, { videoUrl: e.target.value })} /></Field>
                <Field label={tk("offers.admin.academy.question")}><Input value={l.question ?? ""} onChange={(e) => patch(i, { question: e.target.value })} /></Field>
                <Field label={tk("offers.admin.academy.answer")}><Textarea rows={2} value={l.answer ?? ""} onChange={(e) => patch(i, { answer: e.target.value })} /></Field>
              </Card>
            ))}
            <Button type="button" variant="outline" onClick={() => setForm({ ...form, lessons: [...form.lessons, { title: "", body: "" }] })}>{tk("offers.admin.academy.addLesson")}</Button>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.published} onChange={(e) => setForm({ ...form, published: e.target.checked })} />{tk("offers.admin.academy.publish")}</label>
            <div className="flex gap-2"><Button type="submit">{tk("offers.admin.save")}</Button><Button type="button" variant="outline" onClick={() => setForm(null)}>{tk("offers.admin.cancel")}</Button></div>
          </form>
        ) : rows.length ? rows.map((c) => (
          <Card key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-5 text-sm">
            <div><h2 className="font-semibold">{c.title}</h2><p className="text-xs text-muted-foreground">{commercialOffer(c.sku)?.offer} · {tk("offers.admin.academy.count", { n: String(c.lessons.length) })}</p></div>
            <div className="flex items-center gap-2"><Badge variant={c.published ? "success" : "secondary"}>{tk(c.published ? "offers.admin.academy.published" : "offers.admin.academy.draft")}</Badge><Button size="sm" variant="outline" onClick={() => setForm(c)}>{tk("offers.admin.edit")}</Button></div>
          </Card>
        )) : <Card className="p-6 text-sm text-muted-foreground">{tk("offers.admin.academy.empty")}</Card>}
      </div>
    </div>
  );
}

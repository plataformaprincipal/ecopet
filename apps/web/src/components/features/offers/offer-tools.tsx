"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, Field, Notice, useTk } from "./shared";

type Lesson = { title: string; body: string; videoUrl?: string; question?: string; answer?: string };
type Content = { id: string; title: string; summary: string; lessons: Lesson[]; progress: Array<{ completed: number[]; completedAt: string | null }> };

export function CoursePanel() {
  const { tk } = useTk();
  const [rows, setRows] = useState<Content[]>([]);
  const load = useCallback(() => void api<{ contents: Content[] }>("/api/offers/learning").then((r) => r.ok && setRows(r.data.contents)), []);
  useEffect(load, [load]);
  return (
    <div className="space-y-4">
      {rows.map((c) => {
        const done = c.progress[0]?.completed ?? [];
        return (
          <Card key={c.id} className="space-y-3 p-5">
            <h2 className="font-display text-lg font-bold">{c.title}</h2>
            <p className="text-sm text-muted-foreground">{c.summary}</p>
            <p className="text-xs">{tk("offers.course.progress", { done: String(done.length), total: String(c.lessons.length) })}</p>
            {c.lessons.map((l, i) => (
              <details key={i} className="rounded border border-border p-3 text-sm">
                <summary className="min-h-[32px] cursor-pointer font-medium">{done.includes(i) ? "✓ " : ""}{i + 1}. {l.title}</summary>
                <div className="mt-3 space-y-3">
                  {l.videoUrl && <a className="text-ecopet-green underline" href={l.videoUrl} target="_blank" rel="noopener noreferrer">{tk("offers.course.video")}</a>}
                  <p className="whitespace-pre-wrap">{l.body}</p>
                  {l.question && <details><summary className="cursor-pointer">{l.question}</summary><p className="mt-2 whitespace-pre-wrap">{l.answer}</p></details>}
                  <Button size="sm" variant="outline" onClick={async () => { await api("/api/offers/learning", { body: { contentId: c.id, completed: done.includes(i) ? done.filter((x) => x !== i) : [...done, i] } }); load(); }}>{tk(done.includes(i) ? "offers.course.undo" : "offers.course.complete")}</Button>
                </div>
              </details>
            ))}
          </Card>
        );
      })}
    </div>
  );
}

type Keys = { keys: Array<{ id: string; name: string; prefix: string; lastUsedAt: string | null }>; quota: number; used: number };
export function ApiKeysPanel({ hideWhenEmpty }: { hideWhenEmpty: boolean }) {
  const { tk, day, err } = useTk();
  const [d, setD] = useState<Keys | null>(null);
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState("");
  const [msg, setMsg] = useState("");
  const load = useCallback(() => void api<Keys>("/api/offers/api-keys").then((r) => r.ok && setD(r.data)), []);
  useEffect(load, [load]);
  if (!d || (hideWhenEmpty && !d.quota)) return null;
  return (
    <Card className="space-y-3 p-5 text-sm">
      <h2 className="font-semibold">{tk("offers.api.title")}</h2>
      <p>{tk("offers.api.usage", { used: d.used.toLocaleString(), quota: d.quota.toLocaleString() })}</p>
      <pre className="overflow-x-auto rounded bg-muted p-3 text-xs">{`curl -H "Authorization: Bearer SUA_CHAVE" "https://www.eccopet.com/api/v1/products?q=racao&page=1"`}</pre>
      <p className="text-xs text-muted-foreground">{tk("offers.api.resources")}</p>
      {fresh && <Notice tone="success">{tk("offers.api.copyNow")}: <code className="break-all">{fresh}</code></Notice>}
      {msg && <Notice tone="error">{msg}</Notice>}
      <ul className="space-y-1">{d.keys.map((k) => <li key={k.id} className="flex items-center justify-between gap-2"><span>{k.name} <code>{k.prefix}…</code> {k.lastUsedAt ? day(k.lastUsedAt) : ""}</span><button type="button" className="min-h-[36px] text-xs text-ep-danger underline" onClick={async () => { await api("/api/offers/api-keys", { method: "DELETE", body: { id: k.id } }); load(); }}>{tk("offers.api.revoke")}</button></li>)}</ul>
      <form className="flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); setMsg(""); const r = await api<{ key: string }>("/api/offers/api-keys", { body: { name } }); if (r.ok) { setFresh(r.data.key); setName(""); } else setMsg(err(r)); load(); }}>
        <Input className="max-w-xs" required value={name} onChange={(e) => setName(e.target.value)} placeholder={tk("offers.api.name")} aria-label={tk("offers.api.name")} />
        <Button type="submit">{tk("offers.api.create")}</Button>
      </form>
    </Card>
  );
}

type Post = { id: string; content: string; scheduledAt: string; status: string; error: string | null };
export function ScheduledPostsPanel() {
  const { tk, locale, err } = useTk();
  const [posts, setPosts] = useState<Post[]>([]);
  const [content, setContent] = useState("");
  const [at, setAt] = useState("");
  const [msg, setMsg] = useState("");
  const load = useCallback(() => void api<{ posts: Post[] }>("/api/offers/scheduled-posts").then((r) => r.ok && setPosts(r.data.posts)), []);
  useEffect(load, [load]);
  return (
    <Card className="space-y-3 p-5 text-sm">
      <h2 className="font-semibold">{tk("offers.schedule.title")}</h2>
      {msg && <Notice tone="error">{msg}</Notice>}
      <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); setMsg(""); const r = await api("/api/offers/scheduled-posts", { body: { content, scheduledAt: new Date(at).toISOString() } }); if (r.ok) { setContent(""); setAt(""); } else setMsg(err(r)); load(); }}>
        <Field label={tk("offers.schedule.content")}><Textarea required rows={4} maxLength={2000} value={content} onChange={(e) => setContent(e.target.value)} /></Field>
        <Field label={tk("offers.schedule.when")}><Input required type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} /></Field>
        <Button type="submit">{tk("offers.schedule.create")}</Button>
      </form>
      <ul className="divide-y divide-border">{posts.map((p) => <li key={p.id} className="flex items-start justify-between gap-3 py-2"><span><span className="block text-xs text-muted-foreground">{new Date(p.scheduledAt).toLocaleString(locale)} · {tk(`offers.schedule.${p.status}`)}{p.error ? ` · ${p.error}` : ""}</span>{p.content.slice(0, 140)}</span>{p.status === "PENDING" && <button type="button" className="min-h-[36px] text-xs text-ep-danger underline" onClick={async () => { await api("/api/offers/scheduled-posts", { method: "DELETE", body: { id: p.id } }); load(); }}>{tk("offers.schedule.cancel")}</button>}</li>)}</ul>
    </Card>
  );
}

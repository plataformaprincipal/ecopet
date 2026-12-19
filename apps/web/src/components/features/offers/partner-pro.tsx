"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { PlanBenefits } from "@/lib/offers/plans";
import { GroupPanel } from "./group-panel";
import { api, Field, inputClass, Notice, useTk } from "./shared";

type Lead = { id: string; name: string; contact: string | null; stage: string; notes: string | null; valueCents: number | null; followUpAt: string | null };
const STAGES = ["NEW", "CONTACTED", "PROPOSAL", "WON", "LOST"];

export function PartnerPro() {
  const { tk } = useTk();
  const [features, setFeatures] = useState<Set<string> | null>(null);
  const [owners, setOwners] = useState<Array<{ ownerId: string; name: string }>>([]);
  const [owner, setOwner] = useState("");
  const [days, setDays] = useState("30");
  useEffect(() => {
    void Promise.all([api<{ plans: Array<{ benefits: PlanBenefits }> }>("/api/offers/mine"), api<{ shared: Array<{ ownerId: string; name: string }>; limits: { seats: number; units: number } }>("/api/offers/group?kind=team")]).then(([m, g]) => {
      const f = new Set(m.ok ? m.data.plans.flatMap((p) => p.benefits.features as string[]) : []);
      if (g.ok) { setOwners(g.data.shared); if (g.data.limits.seats || g.data.limits.units) f.add("team"); if (!f.size && g.data.shared[0]) setOwner(g.data.shared[0].ownerId); }
      setFeatures(f);
    });
  }, []);
  if (!features) return <p className="text-sm text-muted-foreground">{tk("offers.loading")}</p>;
  if (!features.size && !owners.length) return <Card className="space-y-3 p-6 text-sm"><p>{tk("offers.pro.locked")}</p><Button asChild><Link href="/partner/planos">{tk("offers.pro.seePlans")}</Link></Button></Card>;
  const q = owner ? `&owner=${encodeURIComponent(owner)}` : "";
  return (
    <div className="space-y-6">
      {owners.length > 0 && <Field label={tk("offers.pro.account")}><select className={`${inputClass} max-w-xs`} value={owner} onChange={(e) => setOwner(e.target.value)}><option value="">{tk("offers.pro.mine")}</option>{owners.map((o) => <option key={o.ownerId} value={o.ownerId}>{o.name}</option>)}</select></Field>}
      {(owner || features.has("sales_report")) && (
        <Card className="space-y-3 p-5 text-sm">
          <h2 className="font-semibold">{tk("offers.pro.sales")}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <select className={`${inputClass} w-auto`} value={days} onChange={(e) => setDays(e.target.value)} aria-label={tk("offers.ads.period")}>{["7", "30", "90", "365"].map((d) => <option key={d} value={d}>{tk("offers.pro.days", { n: d })}</option>)}</select>
            <Button asChild><a href={`/api/offers/sales-report?format=pdf&days=${days}${q}`}>{tk("offers.work.downloadPdf")}</a></Button>
            <Button asChild variant="outline"><a href={`/api/offers/sales-report?format=xlsx&days=${days}${q}`}>{tk("offers.work.downloadXlsx")}</a></Button>
          </div>
        </Card>
      )}
      {(owner || features.has("crm")) && <Crm owner={owner} />}
      {!owner && features.has("team") && <GroupPanel kind="team" />}
    </div>
  );
}

function Crm({ owner }: { owner: string }) {
  const { tk, money, day, err } = useTk();
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [msg, setMsg] = useState("");
  const [f, setF] = useState({ name: "", contact: "", value: "", followUp: "", notes: "" });
  const url = `/api/offers/leads${owner ? `?owner=${encodeURIComponent(owner)}` : ""}`;
  const load = useCallback(() => void api<{ leads: Lead[] }>(url).then((r) => (r.ok ? setLeads(r.data.leads) : setMsg(err(r)))), [url, err]);
  useEffect(load, [load]);
  async function send(method: string, body: unknown) { setMsg(""); const r = await api(url, { method, body }); if (!r.ok) setMsg(err(r)); load(); return r.ok; }
  return (
    <Card className="space-y-4 p-5 text-sm">
      <h2 className="font-semibold">{tk("offers.pro.crm")}</h2>
      {msg && <Notice tone="error">{msg}</Notice>}
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={async (e) => {
        e.preventDefault();
        const value = f.value ? Math.round(Number(f.value.replace(",", ".")) * 100) : null;
        if (await send("POST", { name: f.name, contact: f.contact || null, notes: f.notes || null, valueCents: Number.isFinite(value) ? value : null, followUpAt: f.followUp ? new Date(f.followUp).toISOString() : null })) setF({ name: "", contact: "", value: "", followUp: "", notes: "" });
      }}>
        <Field label={`${tk("offers.pro.leadName")} *`}><Input required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label={tk("offers.field.contact")}><Input value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} /></Field>
        <Field label={tk("offers.pro.value")}><Input inputMode="decimal" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></Field>
        <Field label={tk("offers.pro.followUp")}><Input type="datetime-local" value={f.followUp} onChange={(e) => setF({ ...f, followUp: e.target.value })} /></Field>
        <div className="sm:col-span-2"><Field label={tk("offers.pro.notes")}><Textarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field></div>
        <Button type="submit">{tk("offers.pro.addLead")}</Button>
      </form>
      <div className="grid gap-3 md:grid-cols-5">
        {STAGES.map((s) => {
          const rows = (leads ?? []).filter((l) => l.stage === s);
          return (
            <div key={s} className="space-y-2 rounded bg-muted/40 p-2">
              <p className="text-xs font-semibold">{tk(`offers.stage.${s}`)} ({rows.length})</p>
              {rows.map((l) => (
                <div key={l.id} className="space-y-1 rounded border border-border bg-background p-2">
                  <p className="font-medium">{l.name}</p>
                  <p className="break-words text-xs text-muted-foreground">{[l.contact, l.valueCents && money(l.valueCents), l.followUpAt && day(l.followUpAt)].filter(Boolean).join(" · ")}</p>
                  {l.notes && <p className="text-xs">{l.notes}</p>}
                  <select className="h-9 w-full rounded border border-border bg-background text-xs" aria-label={tk("offers.pro.stage")} value={l.stage} onChange={(e) => void send("PATCH", { id: l.id, stage: e.target.value })}>{STAGES.map((x) => <option key={x} value={x}>{tk(`offers.stage.${x}`)}</option>)}</select>
                  <button type="button" className="text-xs text-ep-danger underline" onClick={() => void send("DELETE", { id: l.id })}>{tk("offers.form.remove")}</button>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

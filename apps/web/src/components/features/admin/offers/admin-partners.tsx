"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, Field, Notice, useTk } from "@/components/features/offers/shared";
import { AdminPageHeader } from "../ui/admin-page-header";

type Partner = { id: string; skus: string[]; partnerName: string; legalName: string; cnpj: string; regulatoryId: string | null; redirectUrl: string; description: string | null; disclaimer: string | null; supportContact: string | null; active: boolean; contractNote: string | null; clicks30d: number };
type Offer = { sku: string; family: string; name: string; regulated: boolean };
const EMPTY = { id: "", skus: [] as string[], partnerName: "", legalName: "", cnpj: "", regulatoryId: "", redirectUrl: "", description: "", disclaimer: "", supportContact: "" };

export function AdminPartners() {
  const { tk, err } = useTk();
  const [partners, setPartners] = useState<Partner[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [form, setForm] = useState<typeof EMPTY | null>(null);
  const [activating, setActivating] = useState<{ id: string; note: string; confirmed: boolean } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const URL_ = "/api/admin/parceiros-comerciais";

  const load = useCallback(async () => {
    const r = await api<{ partners: Partner[]; offers: Offer[] }>(URL_);
    if (r.ok) { setPartners(r.data.partners); setOffers(r.data.offers); } else setMsg({ ok: false, text: err(r) });
  }, [err]);
  useEffect(() => { void load(); }, [load]);

  async function send(method: "POST" | "PATCH", body: unknown, done: () => void, text: string) {
    setBusy(true);
    setMsg(null);
    const r = await api(URL_, { method, body });
    setBusy(false);
    if (!r.ok) { setMsg({ ok: false, text: err(r) }); return; }
    done();
    await load();
    setMsg({ ok: true, text });
  }
  const families = [...new Set(offers.map((o) => o.family))];
  const nameOf = (sku: string) => offers.find((o) => o.sku === sku)?.name ?? sku;
  const regulated = form?.skus.some((s) => offers.find((o) => o.sku === s)?.regulated);

  return (
    <div>
      <AdminPageHeader title={tk("offers.admin.partners.title")} description={tk("offers.admin.partners.description")} breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: tk("offers.admin.partners.title") }]}>
        {!form && <Button size="sm" onClick={() => { setForm(EMPTY); setMsg(null); }}>{tk("offers.admin.partners.add")}</Button>}
      </AdminPageHeader>
      <div className="space-y-4 p-4 sm:p-6">
        {msg && <Notice tone={msg.ok ? "success" : "error"}>{msg.text}</Notice>}
        {form && (
          <Card className="p-5">
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const { id, ...rest } = form; void send("POST", { ...rest, ...(id ? { id } : {}) }, () => setForm(null), tk("offers.admin.partners.saved")); }}>
              <div className="grid gap-4 sm:grid-cols-2">
                {(["partnerName", "legalName", "cnpj", "regulatoryId", "redirectUrl", "supportContact"] as const).map((k) => (
                  <Field key={k} label={`${tk(`offers.admin.partners.${k}`)}${["partnerName", "legalName", "cnpj", "redirectUrl"].includes(k) || (k === "regulatoryId" && regulated) ? " *" : ""}`}>
                    <Input value={form[k]} required={["partnerName", "legalName", "cnpj", "redirectUrl"].includes(k)} placeholder={k === "redirectUrl" ? "https://" : undefined} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
                  </Field>
                ))}
              </div>
              <Field label={tk("offers.admin.partners.descriptionField")}><Textarea rows={2} maxLength={400} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
              <Field label={tk("offers.admin.partners.disclaimer")}><Textarea rows={2} maxLength={1000} value={form.disclaimer} onChange={(e) => setForm({ ...form, disclaimer: e.target.value })} /></Field>
              <fieldset className="space-y-3">
                <legend className="text-sm font-medium">{tk("offers.admin.partners.skus")} *</legend>
                {families.map((f) => (
                  <div key={f}>
                    <p className="text-xs font-semibold text-muted-foreground">{tk(`offers.family.${f}`)}</p>
                    <div className="grid gap-1 sm:grid-cols-2">
                      {offers.filter((o) => o.family === f).map((o) => (
                        <label key={o.sku} className="flex min-h-[36px] items-center gap-2 text-sm">
                          <input type="checkbox" checked={form.skus.includes(o.sku)} onChange={(e) => setForm({ ...form, skus: e.target.checked ? [...form.skus, o.sku] : form.skus.filter((s) => s !== o.sku) })} />
                          {o.name}
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </fieldset>
              <div className="flex gap-2">
                <Button type="submit" disabled={busy || !form.skus.length}>{tk("offers.admin.save")}</Button>
                <Button type="button" variant="outline" onClick={() => setForm(null)}>{tk("offers.admin.cancel")}</Button>
              </div>
            </form>
          </Card>
        )}
        {!form && !partners.length && <Card className="p-6 text-sm text-muted-foreground">{tk("offers.admin.partners.empty")}</Card>}
        {partners.map((p) => (
          <Card key={p.id} className="space-y-3 p-5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><h2 className="font-semibold">{p.partnerName}</h2><p className="text-xs text-muted-foreground">{p.legalName} · CNPJ {p.cnpj}{p.regulatoryId ? ` · ${p.regulatoryId}` : ""}</p></div>
              <Badge variant={p.active ? "success" : "secondary"}>{tk(p.active ? "offers.admin.partners.on" : "offers.admin.partners.off")}</Badge>
            </div>
            <p>{p.skus.map(nameOf).join(", ")}</p>
            <p className="break-all text-xs text-muted-foreground">{p.redirectUrl}</p>
            <p className="text-xs">{tk("offers.admin.partners.clicks", { n: String(p.clicks30d) })}</p>
            {activating?.id === p.id ? (
              <form className="space-y-3 rounded border border-border p-3" onSubmit={(e) => { e.preventDefault(); void send("PATCH", { id: p.id, active: true, contractConfirmed: activating.confirmed, note: activating.note }, () => setActivating(null), tk("offers.admin.partners.activated")); }}>
                <Field label={tk("offers.admin.partners.contractNote")}><Textarea required minLength={10} rows={2} value={activating.note} onChange={(e) => setActivating({ ...activating, note: e.target.value })} /></Field>
                <label className="flex items-start gap-2"><input type="checkbox" required className="mt-1" checked={activating.confirmed} onChange={(e) => setActivating({ ...activating, confirmed: e.target.checked })} /><span>{tk("offers.admin.partners.contractConfirm")}</span></label>
                <div className="flex gap-2"><Button type="submit" disabled={busy}>{tk("offers.admin.partners.activate")}</Button><Button type="button" variant="outline" onClick={() => setActivating(null)}>{tk("offers.admin.cancel")}</Button></div>
              </form>
            ) : (
              <div className="flex flex-wrap gap-2">
                {p.active ? (
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => void send("PATCH", { id: p.id, active: false }, () => undefined, tk("offers.admin.partners.deactivated"))}>{tk("offers.admin.partners.deactivate")}</Button>
                ) : (
                  <Button size="sm" onClick={() => setActivating({ id: p.id, note: p.contractNote ?? "", confirmed: false })}>{tk("offers.admin.partners.activate")}</Button>
                )}
                <Button size="sm" variant="outline" onClick={() => setForm({ id: p.id, skus: p.skus, partnerName: p.partnerName, legalName: p.legalName, cnpj: p.cnpj, regulatoryId: p.regulatoryId ?? "", redirectUrl: p.redirectUrl, description: p.description ?? "", disclaimer: p.disclaimer ?? "", supportContact: p.supportContact ?? "" })}>{tk("offers.admin.edit")}</Button>
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}

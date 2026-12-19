"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MercadoPagoCheckout } from "@/components/features/marketplace/mercado-pago-checkout";
import type { StoreOffer } from "@/lib/offers/catalog";
import { api, Field, inputClass, Notice, useTk } from "./shared";

type Pay = { orderId: string; total: number };

/**
 * Loja de ofertas. Mostra só o que pode ser comprado agora e, para seguros,
 * planos de saúde e afins, o botão que leva ao parceiro ativado no Admin.
 */
export function OfferStore({ families, title, subtitle, filterable = false, hideWhenEmpty = false, audience }: { audience?: "ANY" | "PARTNER"; families?: string[]; title?: string; subtitle?: string; filterable?: boolean; hideWhenEmpty?: boolean }) {
  const { tk, money, err } = useTk();
  const router = useRouter();
  const [offers, setOffers] = useState<StoreOffer[] | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [family, setFamily] = useState("");
  const [cycle, setCycle] = useState<"month" | "year">("month");
  const [pets, setPets] = useState<Array<{ id: string; name: string }>>([]);
  const [petId, setPetId] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [pay, setPay] = useState<Pay | null>(null);
  const key = families?.join(",") ?? "";

  const load = useCallback(async () => {
    const r = await api<{ offers: StoreOffer[]; signedIn: boolean; role: string | null }>(`/api/offers${key ? `?family=${key}` : ""}`);
    if (!r.ok) { setOffers([]); setMsg(err(r)); return; }
    setOffers(r.data.offers);
    setRole(r.data.role);
    if (!r.data.signedIn) return;
    const p = await api<{ pets: Array<{ id: string; name: string }> }>("/api/ai-commerce/pets");
    if (p.ok) { setPets(p.data.pets ?? []); if (p.data.pets?.length === 1) setPetId(p.data.pets[0]!.id); }
    const s = await fetch("/api/auth/session", { credentials: "include" }).then((x) => x.json()).catch(() => null);
    setEmail(s?.user?.email ?? s?.data?.user?.email ?? "");
  }, [key, err]);
  useEffect(() => { void load(); }, [load]);

  const present = useMemo(() => [...new Set((offers ?? []).map((o) => o.family))], [offers]);
  const shown = (offers ?? []).filter((o) => (!family || o.family === family) && (!audience || o.audience === audience));
  const hasYear = shown.some((o) => o.annualCents);
  const anyPet = shown.some((o) => o.needsPet);

  async function buy(o: StoreOffer, usePlan: boolean) {
    setMsg("");
    if (!role) { router.push(`/login?callbackUrl=${encodeURIComponent(window.location.pathname)}`); return; }
    if (o.needsPet && !petId) { setMsg(tk(pets.length ? "offers.choosePet" : "offers.noPet")); return; }
    setBusy(o.sku);
    const r = await api<{ orderId?: string; total?: number; purchaseId?: string; free: boolean }>("/api/offers/purchase", {
      body: { sku: o.sku, cycle: o.annualCents ? cycle : undefined, petId: o.needsPet ? petId : null, usePlan },
      headers: { "Idempotency-Key": crypto.randomUUID() },
    });
    setBusy("");
    if (!r.ok) { setMsg(err(r)); return; }
    if (r.data.purchaseId) { router.push(`/minhas-ofertas/${r.data.purchaseId}`); return; }
    setPay({ orderId: r.data.orderId!, total: r.data.total! });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (hideWhenEmpty && (!offers || !offers.length)) return null;

  return (
    <section className="space-y-5">
      {title && (
        <div>
          <h2 className="font-display text-2xl font-bold">{tk(title)}</h2>
          {subtitle && <p className="mt-1 text-sm text-muted-foreground">{tk(subtitle)}</p>}
        </div>
      )}
      {msg && <Notice tone="error">{msg}</Notice>}
      {pay && (
        <Card className="space-y-3 p-5">
          <h3 className="font-semibold">{tk("offers.payment")}</h3>
          <MercadoPagoCheckout orderId={pay.orderId} amount={pay.total} payerEmail={email} onPaid={() => router.push(`/checkout/sucesso/${pay.orderId}`)} onCancel={() => setPay(null)} />
        </Card>
      )}
      {filterable && present.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {["", ...present].map((f) => (
            <button key={f || "all"} type="button" aria-pressed={family === f} onClick={() => setFamily(f)} className={`min-h-[40px] shrink-0 rounded-full border px-4 text-sm ${family === f ? "border-ecopet-green bg-ecopet-green/10 font-semibold text-ecopet-green" : "border-border"}`}>
              {f ? tk(`offers.family.${f}`) : tk("offers.all")}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-end gap-3">
        {hasYear && (
          <div className="flex rounded-full border border-border p-1 text-sm">
            {(["month", "year"] as const).map((c) => (
              <button key={c} type="button" aria-pressed={cycle === c} onClick={() => setCycle(c)} className={`min-h-[36px] rounded-full px-4 ${cycle === c ? "bg-ecopet-green text-white" : ""}`}>{tk(`offers.${c}ly`)}</button>
            ))}
          </div>
        )}
        {anyPet && pets.length > 0 && (
          <div className="w-full max-w-xs">
            <Field label={tk("offers.pet")}>
              <select className={inputClass} value={petId} onChange={(e) => setPetId(e.target.value)}>
                <option value="">{tk("offers.choosePet")}</option>
                {pets.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
          </div>
        )}
      </div>
      {!offers && <p className="text-sm text-muted-foreground">{tk("offers.loading")}</p>}
      {offers && !shown.length && <p className="text-sm text-muted-foreground">{tk("offers.empty")}</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((o) => (
          <Card key={o.sku} className="flex flex-col gap-3 p-5" data-testid={`offer-${o.sku}`}>
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-display text-lg font-bold">{o.name}</h3>
              {o.includedInPlan && <Badge variant="success">{tk("offers.included")}</Badge>}
            </div>
            {o.benefits ? <PlanBenefitsList b={o.benefits} /> : <p className="text-sm text-muted-foreground">{o.deliver}</p>}
            {o.formats.length > 0 && !o.benefits && <p className="text-xs text-muted-foreground">{tk("offers.youGet")}: {o.formats.map((f) => tk(`offers.format.${f}`)).join(", ")}</p>}
            <div className="mt-auto space-y-2">
              {o.partners.length > 0 ? (
                o.partners.map((p) => (
                  <div key={p.id} className="space-y-2 rounded-[var(--radius-sm)] border border-border p-3 text-sm">
                    <p className="font-medium">{p.partnerName}</p>
                    <p className="text-xs text-muted-foreground">{p.legalName}{p.regulatoryId ? ` · ${p.regulatoryId}` : ""}</p>
                    {p.description && <p className="text-xs">{p.description}</p>}
                    <Button asChild className="w-full">
                      <a href={`/api/offers/partner/${p.id}?sku=${o.sku}`} target="_blank" rel="noopener sponsored">
                        {tk("offers.goToPartner")} <ExternalLink className="h-4 w-4" aria-hidden />
                      </a>
                    </Button>
                    <p className="text-xs text-muted-foreground">{p.disclaimer || tk("offers.partnerDisclaimer")}</p>
                  </div>
                ))
              ) : (
                <>
                  <p className="text-2xl font-bold">
                    {money((cycle === "year" && o.annualCents) || o.priceCents || 0)}
                    {o.cycle === "month" && <span className="text-sm font-normal text-muted-foreground"> / {tk(cycle === "year" && o.annualCents ? "offers.perYear" : "offers.perMonth")}</span>}
                  </p>
                  {o.cycle === "month" && <p className="text-xs text-muted-foreground">{tk("offers.noAutoRenew")}</p>}
                  {o.includedInPlan && <Button className="w-full" disabled={Boolean(busy)} onClick={() => buy(o, true)}>{tk("offers.usePlan")}</Button>}
                  <Button className="w-full" variant={o.includedInPlan ? "outline" : "default"} disabled={Boolean(busy)} onClick={() => buy(o, false)}>
                    {busy === o.sku ? tk("offers.processing") : tk(o.cycle === "month" ? "offers.subscribe" : "offers.buy")}
                  </Button>
                </>
              )}
            </div>
          </Card>
        ))}
      </div>
      {role && <p className="text-sm"><Link className="text-ecopet-green underline" href="/minhas-ofertas">{tk("offers.mine.title")}</Link></p>}
    </section>
  );
}

export function PlanBenefitsList({ b }: { b: NonNullable<StoreOffer["benefits"]> }) {
  const { tk, money } = useTk();
  const n = (v: number) => ({ n: v.toLocaleString() });
  const rows = [
    b.toolUses && tk("offers.plan.toolUses", n(b.toolUses)),
    b.docs && tk("offers.plan.docs", { n: String(b.docs), max: money(b.docMaxCents) }),
    b.agentCredits && tk("offers.plan.agentCredits", n(b.agentCredits)),
    b.storageGb && tk("offers.plan.storage", n(b.storageGb)),
    b.ads && tk("offers.plan.ads", n(b.ads)),
    b.seats && tk(b.features.includes("family") ? "offers.plan.family" : "offers.plan.seats", n(b.seats)),
    b.units && tk("offers.plan.units", n(b.units)),
    b.apiCalls && tk("offers.plan.api", n(b.apiCalls)),
    b.features.includes("sales_report") && tk("offers.plan.sales_report"),
    b.features.includes("product_report") && tk("offers.plan.product_report"),
    b.features.includes("crm") && tk("offers.plan.crm"),
  ].filter(Boolean) as string[];
  return <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">{rows.map((r) => <li key={r}>{r}</li>)}</ul>;
}

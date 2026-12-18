"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "@/providers/i18n-provider";
import type { TranslationKey } from "@/lib/i18n/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { AdminPageHeader } from "../ui/admin-page-header";
import { lifecycleVariant } from "./admin-monetization-panel";
import type { SkuState } from "@/lib/monetization/types";

type Check = { id: string; group: string; status: "PASSED" | "FAILED" | "BLOCKED"; evidence: string };
type Run = { id: string; suite: string; modality: string; result: string; checks: Check[]; durationMs: number; createdAt: string };
type Event = { id: string; action: string; fromState: string | null; toState: string | null; reason: string | null; actorId: string | null; createdAt: string };
type Detail = { state: SkuState; allowedTargets: string[]; events: Event[]; testRuns: Run[] };

const DOCUMENTAL = new Set(["RADIOLOGIST", "INSURER_CONTRACT", "SUSEP_LEGAL_REVIEW", "IOT_SUPPLIER_CONTRACT", "ADS_ACCOUNT_ACCESS", "API_KEYS_PORTAL", "PLAN_BENEFITS_MAPPED", "HUMAN_REVIEW", "COMMERCIAL_TABLE_PRICE"]);

export function AdminMonetizationSku({ sku }: { sku: string }) {
  const { t } = useTranslation();
  const tk = (k: string, p?: Record<string, string>) => t(k as TranslationKey, p);
  const [data, setData] = useState<Detail | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [lastRun, setLastRun] = useState<Run | null>(null);

  const load = useCallback(async () => {
    const r = await fetch(`/api/admin/monetizacao/${encodeURIComponent(sku)}`, { cache: "no-store" });
    const j = await r.json().catch(() => null);
    if (j?.success) setData(j.data);
    else setMsg({ ok: false, text: tk("mon.sku.loadError") });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sku]);

  useEffect(() => {
    void load();
  }, [load]);

  async function post(path: string, body: unknown) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch(`/api/admin/monetizacao/${encodeURIComponent(sku)}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await r.json().catch(() => null);
      if (!j?.success) {
        const code = j?.error?.code ?? "ERROR";
        setMsg({ ok: false, text: tk(`mon.err.${code}`) });
        return null;
      }
      setMsg({ ok: true, text: tk("mon.sku.saved") });
      await load();
      return j.data;
    } finally {
      setBusy(false);
    }
  }

  async function runTests(real: boolean) {
    const out = await post("test", { real });
    if (out) setLastRun({ id: out.runId, suite: real ? "FULL" : "INTERNAL", modality: out.modality, result: out.result, checks: out.checks, durationMs: 0, createdAt: new Date().toISOString() });
  }

  if (!data) {
    return <p className="p-6 text-sm text-muted-foreground">{msg?.text ?? tk("mon.panel.loading")}</p>;
  }
  const s = data.state;
  const run = lastRun ?? data.testRuns[0] ?? null;

  return (
    <div>
      <AdminPageHeader
        title={`${s.sku} · ${s.name}`}
        description={tk(`mon.exec.${s.executor}`)}
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: tk("mon.panel.title"), href: "/admin/monetizacao" }, { label: s.sku }]}
      >
        <Badge variant={lifecycleVariant(s.lifecycle)}>{tk(`mon.state.${s.lifecycle}`)}</Badge>
      </AdminPageHeader>

      <div className="grid gap-4 p-4 sm:p-6 lg:grid-cols-2">
        {msg && <p className={`text-sm lg:col-span-2 ${msg.ok ? "text-ep-success" : "text-ep-danger"}`}>{msg.text}</p>}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{tk("mon.sku.overview")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row label={tk("mon.sku.source")} value={tk(`mon.source.${s.source}`)} />
            <Row label={tk("mon.col.price")} value={s.priceCents !== null ? `R$ ${(s.priceCents / 100).toFixed(2)}${s.billingCycle ? ` / ${tk(`mon.cycle.${s.billingCycle}`)}` : ""}` : "—"} />
            {s.annualPriceCents !== null && <Row label={tk("mon.sku.annual")} value={`R$ ${(s.annualPriceCents / 100).toFixed(2)}`} />}
            <Row label={tk("mon.sku.commission")} value={s.policyCommissionBps !== null ? `${s.policyCommissionBps / 100}%` : tk("mon.sku.ownRevenue")} />
            <Row label={tk("mon.col.integration")} value={s.integrations.map((c) => tk(`mon.int.${c}`)).join(", ") || "—"} />
            <Row label={tk("mon.col.deliverables")} value={s.deliverables.map((c) => tk(`mon.del.${c}`)).join(", ") || "—"} />
            <Row label={tk("mon.sku.requirements")} value={s.requirements.map((c) => tk(`mon.req.${c}`)).join(", ") || "—"} />
            {s.executorRef && <Row label={tk("mon.sku.executorRef")} value={s.executorRef} />}
            {s.supersededBy && (
              <Row
                label={tk("mon.sku.supersededBy")}
                value={
                  <Link className="text-ecopet-green hover:underline" href={`/admin/monetizacao/${s.supersededBy}`}>
                    {s.supersededBy}
                  </Link>
                }
              />
            )}
            {s.replaces.length > 0 && (
              <Row
                label={tk("mon.sku.replaces")}
                value={
                  <span className="flex flex-wrap gap-1">
                    {s.replaces.map((r) => (
                      <Link key={r} className="font-mono text-xs text-ecopet-green hover:underline" href={`/admin/monetizacao/${r}`}>
                        {r}
                      </Link>
                    ))}
                  </span>
                }
              />
            )}
            {s.grandfathered && <p className="text-xs text-ep-warning">{tk("mon.sku.grandfatheredNote")}</p>}
            <Row label={tk("mon.col.homologation")} value={s.homologatedAt ? s.homologatedAt.slice(0, 10) : "—"} />
            <Row label={tk("mon.sku.approvedAt")} value={s.approvedAt ? s.approvedAt.slice(0, 10) : "—"} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{tk("mon.sku.lifecycle")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="text-xs text-muted-foreground">{tk("mon.sku.lifecycleHelp")}</p>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder={tk("mon.sku.reason")} aria-label={tk("mon.sku.reason")} rows={2} />
            <div className="flex flex-wrap gap-2">
              {data.allowedTargets.map((to) => (
                <Button key={to} size="sm" variant={to === "ACTIVE" ? "primary" : "outline"} disabled={busy} onClick={() => void post("transition", { to, reason: reason || null })}>
                  {to === "ACTIVE" && s.lifecycle === "ACTIVE" ? tk("mon.sku.formalApprove") : tk(`mon.state.${to}`)}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">{tk("mon.lab.title")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="text-xs text-muted-foreground">{tk("mon.lab.help")}</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={busy} onClick={() => void runTests(false)}>
                {tk("mon.lab.runInternal")}
              </Button>
              <Button size="sm" disabled={busy} onClick={() => void runTests(true)}>
                {tk("mon.lab.runReal")}
              </Button>
            </div>
            {run && (
              <div className="space-y-2">
                <p>
                  <Badge variant={run.result === "PASSED" ? "success" : run.result === "FAILED" ? "destructive" : "warning"}>{tk(`mon.result.${run.result}`)}</Badge>{" "}
                  <span className="text-xs text-muted-foreground">
                    {tk(`mon.modality.${run.modality}`)} · {run.createdAt.slice(0, 16).replace("T", " ")}
                  </span>
                </p>
                <ul className="divide-y divide-border rounded-[var(--radius-sm)] border border-border">
                  {run.checks.map((c) => (
                    <li key={`${c.group}-${c.id}`} className="flex gap-3 px-3 py-2 text-xs">
                      <span className={c.status === "PASSED" ? "text-ep-success" : c.status === "FAILED" ? "text-ep-danger" : "text-ep-warning"}>{tk(`mon.result.${c.status}`)}</span>
                      <span className="font-mono">{c.id}</span>
                      <span className="text-muted-foreground">{c.evidence}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {s.requirements.some((r) => DOCUMENTAL.has(r)) && (
              <div className="space-y-2 border-t border-border pt-3">
                <p className="text-xs font-semibold">{tk("mon.attest.title")}</p>
                <p className="text-xs text-muted-foreground">{tk("mon.attest.help")}</p>
                <div className="flex flex-wrap gap-2">
                  {s.requirements
                    .filter((r) => DOCUMENTAL.has(r))
                    .map((code) => (
                      <Button key={code} size="sm" variant="outline" disabled={busy || reason.trim().length < 10} onClick={() => void post("attest", { code, note: reason })}>
                        {tk("mon.attest.button", { req: tk(`mon.req.${code}`) })}
                      </Button>
                    ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">{tk("mon.sku.history")}</CardTitle>
          </CardHeader>
          <CardContent>
            {data.events.length === 0 ? (
              <p className="text-sm text-muted-foreground">{tk("mon.sku.noHistory")}</p>
            ) : (
              <ul className="space-y-1 text-xs">
                {data.events.map((e) => (
                  <li key={e.id}>
                    <span className="text-muted-foreground">{e.createdAt.slice(0, 16).replace("T", " ")}</span> · <span className="font-mono">{e.action}</span>
                    {e.fromState || e.toState ? ` · ${e.fromState ?? "—"} → ${e.toState ?? "—"}` : ""}
                    {e.reason ? ` · ${e.reason}` : ""}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="w-40 shrink-0 text-muted-foreground">{label}</span>
      <span>{value}</span>
    </div>
  );
}

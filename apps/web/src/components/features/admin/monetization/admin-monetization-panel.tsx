"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "@/providers/i18n-provider";
import type { TranslationKey } from "@/lib/i18n/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { AdminPageHeader } from "../ui/admin-page-header";
import { EXECUTOR_MODALITIES, LIFECYCLE_STATES, type SkuState } from "@/lib/monetization/types";

type Payload = {
  rows: SkuState[];
  migrated: boolean;
  counts: { total: number; byLifecycle: Record<string, number>; byExecutor: Record<string, number> };
};

type ReleaseRow = { sku: string; name: string; result: string; activated: boolean; detail: string };

/** Testa uma oferta; tenta de novo em queda de conexão. null = servidor não respondeu. */
async function testOne(next: { sku: string; name: string }): Promise<ReleaseRow | null> {
  for (const wait of [0, 3000, 8000, 15000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    try {
      const res = await fetch("/api/admin/monetizacao/bulk-release", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sku: next.sku }) });
      const j = await res.json();
      if (j?.success) return j.data.row as ReleaseRow;
      if (j?.error) return { ...next, result: "FAILED", activated: false, detail: j.error.message ?? "" };
    } catch {
      /* conexão caiu ou resposta não é JSON: tenta de novo */
    }
  }
  return null;
}

export function lifecycleVariant(state: string): "success" | "warning" | "destructive" | "secondary" | "verified" {
  if (state === "ACTIVE") return "success";
  if (state === "HOMOLOGATED" || state === "PENDING_ADMIN_APPROVAL") return "verified";
  if (state === "TEST_FAILED" || state === "SUSPENDED" || state === "DISCONTINUED") return "destructive";
  if (state === "READY_FOR_TEST" || state === "TESTING") return "warning";
  return "secondary";
}

export function AdminMonetizationPanel() {
  const { t, locale } = useTranslation();
  const tk = (k: string, p?: Record<string, string>) => t(k as TranslationKey, p);
  const [data, setData] = useState<Payload | null>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState("");
  const [state, setState] = useState("");
  const [executor, setExecutor] = useState("");
  const [releasing, setReleasing] = useState(false);
  const [release, setRelease] = useState<{ rows: ReleaseRow[]; activated: number; total: number } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [interrupted, setInterrupted] = useState(false);
  const [releaseFailed, setReleaseFailed] = useState(false);

  function load() {
    fetch("/api/admin/monetizacao", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (j?.success) setData(j.data);
        setFailed(!j?.success);
      })
      .catch(() => setFailed(true));
  }

  useEffect(load, []);

  /** Uma oferta por vez (3 em paralelo): testes de IA levam de segundos a minutos. */
  async function releaseReady() {
    setReleasing(true);
    setReleaseFailed(false);
    setConfirming(false);
    setInterrupted(false);
    try {
      const list = await fetch("/api/admin/monetizacao/bulk-release", { cache: "no-store" }).then((r) => r.json());
      if (!list?.success) throw new Error();
      const pending: { sku: string; name: string }[] = [...list.data.rows];
      const done: ReleaseRow[] = [];
      const total = pending.length;
      setRelease({ rows: [], activated: 0, total });
      let offline = false;
      const worker = async () => {
        for (let next = pending.shift(); next && !offline; next = pending.shift()) {
          const row = await testOne(next);
          // Sem resposta do servidor não é reprovação: para tudo e deixa o resto para retomar.
          if (!row) {
            offline = true;
            break;
          }
          done.push(row);
          setRelease({ rows: [...done], activated: done.filter((r) => r.activated).length, total });
        }
      };
      await Promise.all([worker(), worker(), worker()]);
      setInterrupted(offline);
    } catch {
      setReleaseFailed(true);
    } finally {
      setReleasing(false);
      load();
    }
  }

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (data?.rows ?? []).filter(
      (r) =>
        (!state || r.lifecycle === state) &&
        (!executor || r.executor === executor) &&
        (!needle || r.sku.toLowerCase().includes(needle) || r.name.toLowerCase().includes(needle))
    );
  }, [data, q, state, executor]);

  const sellable = data?.counts.byLifecycle.ACTIVE ?? 0;
  const grandfathered = (data?.rows ?? []).filter((r) => r.lifecycle === "ACTIVE" && r.grandfathered && !r.approvedAt).length;
  const exportHref = (format: string) => `/api/admin/monetizacao/export?format=${format}&locale=${encodeURIComponent(locale)}`;

  return (
    <div>
      <AdminPageHeader
        title={tk("mon.panel.title")}
        description={tk("mon.panel.description")}
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: tk("mon.panel.title") }]}
      >
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setConfirming(true)} disabled={releasing || confirming}>
            {releasing ? tk("mon.panel.releasing") : tk("mon.panel.releaseReady")}
          </Button>
          {(["csv", "xlsx", "pdf"] as const).map((f) => (
            <Button key={f} asChild variant="outline" size="sm">
              <a href={exportHref(f)}>{tk(`mon.export.${f}`)}</a>
            </Button>
          ))}
        </div>
      </AdminPageHeader>

      <div className="space-y-4 p-4 sm:p-6">
        {confirming && (
          <Card>
            <CardContent className="space-y-3 p-4 text-sm sm:p-4">
              <p>{tk("mon.panel.releaseConfirm")}</p>
              <div className="flex gap-2">
                <Button size="sm" onClick={releaseReady}>{tk("mon.panel.releaseStart")}</Button>
                <Button size="sm" variant="outline" onClick={() => setConfirming(false)}>{tk("offers.admin.cancel")}</Button>
              </div>
            </CardContent>
          </Card>
        )}
        {failed && <p className="text-sm text-ep-danger">{tk("mon.panel.loadError")}</p>}
        {releaseFailed && <p className="text-sm text-ep-danger">{tk("mon.panel.releaseError")}</p>}
        {interrupted && <p role="alert" className="text-sm text-ep-warning">{tk("mon.panel.releaseInterrupted")}</p>}
        {release && (
          <Card>
            <CardContent className="space-y-2 p-4 text-sm sm:p-4">
              <p className="font-medium">{tk("mon.panel.releaseDone", { n: String(release.activated), total: String(release.total) })}</p>
              <ul className="space-y-1 text-xs">
                {release.rows.map((r) => (
                  <li key={r.sku}>
                    <span className="font-mono">{r.sku}</span> {r.name}:{" "}
                    {r.activated ? tk("mon.panel.releaseActivated") : `${tk(`mon.result.${r.result}`)}${r.detail ? ` (${r.detail})` : ""}`}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
        {data && !data.migrated && (
          <Card>
            <CardContent className="p-4 text-sm text-ep-warning sm:p-4">{tk("mon.panel.notMigrated")}</CardContent>
          </Card>
        )}

        {data && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label={tk("mon.panel.total")} value={data.counts.total} />
            <Stat label={tk("mon.panel.sellable")} value={sellable} />
            <Stat label={tk("mon.panel.grandfathered")} value={grandfathered} />
            <Stat label={tk("mon.panel.blocked")} value={data.counts.total - sellable} />
          </div>
        )}

        {data && (
          <div className="flex flex-wrap gap-2">
            {LIFECYCLE_STATES.filter((s) => data.counts.byLifecycle[s]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setState(state === s ? "" : s)}
                className={`rounded-full border px-3 py-1 text-xs ${state === s ? "border-ecopet-green bg-ecopet-green/10" : "border-border"}`}
              >
                {tk(`mon.state.${s}`)} · {data.counts.byLifecycle[s]}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Input className="max-w-xs" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tk("mon.panel.search")} aria-label={tk("mon.panel.search")} />
          <select
            className="h-10 rounded-[var(--radius-sm)] border border-border bg-background px-3 text-sm"
            value={executor}
            onChange={(e) => setExecutor(e.target.value)}
            aria-label={tk("mon.col.executor")}
          >
            <option value="">{tk("mon.panel.allExecutors")}</option>
            {EXECUTOR_MODALITIES.map((m) => (
              <option key={m} value={m}>
                {tk(`mon.exec.${m}`)}
              </option>
            ))}
          </select>
        </div>

        {!data && !failed && <p className="text-sm text-muted-foreground">{tk("mon.panel.loading")}</p>}

        {data && (
          <div className="overflow-x-auto rounded-[var(--radius-md)] border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">{tk("mon.col.sku")}</th>
                  <th className="px-3 py-2">{tk("mon.col.product")}</th>
                  <th className="px-3 py-2">{tk("mon.col.price")}</th>
                  <th className="px-3 py-2">{tk("mon.col.executor")}</th>
                  <th className="px-3 py-2">{tk("mon.col.test")}</th>
                  <th className="px-3 py-2">{tk("mon.col.status")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.sku} className="border-t border-border">
                    <td className="px-3 py-2 font-mono text-xs">
                      <Link className="text-ecopet-green hover:underline" href={`/admin/monetizacao/${encodeURIComponent(r.sku)}`}>
                        {r.sku}
                      </Link>
                    </td>
                    <td className="px-3 py-2">{r.name}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{r.priceCents !== null ? `R$ ${(r.priceCents / 100).toFixed(2)}` : "—"}</td>
                    <td className="px-3 py-2 text-xs">{tk(`mon.exec.${r.executor}`)}</td>
                    <td className="px-3 py-2 text-xs">{tk(`mon.result.${r.lastTest?.result ?? "NOT_TESTED"}`)}</td>
                    <td className="px-3 py-2">
                      <Badge variant={lifecycleVariant(r.lifecycle)}>{tk(`mon.state.${r.lifecycle}`)}</Badge>
                      {r.lifecycle === "ACTIVE" && r.grandfathered && !r.approvedAt && (
                        <span className="ml-2 text-xs text-ep-warning">{tk("mon.panel.formalApprovalPending")}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <CardContent className="p-4 sm:p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-bold">{value}</p>
      </CardContent>
    </Card>
  );
}

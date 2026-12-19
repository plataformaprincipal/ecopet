"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "@/providers/i18n-provider";
import type { TranslationKey } from "@/lib/i18n/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminPageHeader } from "./ui/admin-page-header";

type Line = { code: string; key: string; group: string; cents: number; estimated?: boolean };
type Dre = {
  period: string;
  lines: Line[];
  totals: Record<string, number>;
  info: { aiCostUsdEstimated: number; paymentFeesEstimated: boolean };
};
type Closing = {
  id: string;
  period: string;
  status: string;
  snapshotHash: string;
  closedAt: string;
  notes: string | null;
  reopenedAt: string | null;
  reopenReason: string | null;
};

const GROUPS = [
  { group: "REVENUE", total: "grossRevenueCents" },
  { group: "DEDUCTION", total: "netRevenueCents" },
  { group: "COST", total: "grossProfitCents" },
  { group: "EXPENSE", total: "resultCents" },
] as const;

const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function currentPeriod() {
  const d = new Date(Date.now() - 3 * 3_600_000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function AdminDrePanel() {
  const { t, locale } = useTranslation();
  const [period, setPeriod] = useState(currentPeriod());
  const [dre, setDre] = useState<Dre | null>(null);
  const [closing, setClosing] = useState<{ id: string; closedAt: string } | null>(null);
  const [drift, setDrift] = useState(false);
  const [history, setHistory] = useState<Closing[]>([]);
  const [notes, setNotes] = useState("");
  const [reopen, setReopen] = useState<{ id: string; reason: string } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const fail = useCallback((code?: string) => setError(t("erp.apar.error", { code: code ?? "ERRO" })), [t]);

  const load = useCallback(async () => {
    setError("");
    const [res, hRes] = await Promise.all([
      fetch(`/api/admin/contabil/dre?period=${period}`, { credentials: "include" }),
      fetch("/api/admin/contabil/fechamentos", { credentials: "include" }),
    ]);
    const json = await res.json().catch(() => null);
    const hJson = await hRes.json().catch(() => null);
    if (!res.ok || !json?.success) return fail(json?.error?.code);
    setDre(json.data.live);
    setClosing(json.data.closing);
    setDrift(json.data.driftSinceClose);
    if (hJson?.success) setHistory(hJson.data.closings);
  }, [period, fail]);

  useEffect(() => {
    void load();
  }, [load]);

  async function send(method: "POST" | "PATCH", body: unknown) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/contabil/fechamentos", {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        fail(json?.error?.code);
        return false;
      }
      await load();
      return true;
    } finally {
      setBusy(false);
    }
  }

  const label = (key: string) => t(`erp.dre.l.${key}` as TranslationKey);

  return (
    <div className="space-y-4 p-6">
      <AdminPageHeader title={t("erp.dre.title")} description={t("erp.dre.description")} />

      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">
          {t("erp.dre.month")}
          <Input type="month" value={period} onChange={(e) => e.target.value && setPeriod(e.target.value)} />
        </label>
        {(["csv", "xlsx", "pdf"] as const).map((f) => (
          <a key={f} className="text-sm underline" href={`/api/admin/contabil/dre?period=${period}&format=${f}&locale=${locale}`}>
            {t("erp.export.as", { format: f.toUpperCase() })}
          </a>
        ))}
      </div>

      {error ? <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p> : null}

      <p className="text-sm">
        {closing ? t("erp.dre.closedAt", { date: new Date(closing.closedAt).toLocaleString("pt-BR") }) : t("erp.dre.open")}
      </p>
      {drift ? <p role="alert" className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm">{t("erp.dre.drift")}</p> : null}

      {dre ? (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="p-2">{t("erp.dre.account")}</th>
                  <th className="p-2" />
                  <th className="p-2 text-right">{t("erp.dre.value")}</th>
                </tr>
              </thead>
              <tbody>
                {GROUPS.map(({ group, total }) => (
                  <GroupRows key={group} title={t(`erp.dre.g.${group}` as TranslationKey)} lines={dre.lines.filter((l) => l.group === group)} label={label} estimatedLabel={t("erp.dre.estimated")}>
                    <tr className="border-t bg-muted/40 font-semibold">
                      <td className="p-2" colSpan={2}>{t(`erp.dre.t.${total}` as TranslationKey)}</td>
                      <td className={`p-2 text-right tabular-nums ${dre.totals[total] < 0 ? "text-destructive" : ""}`}>{brl(dre.totals[total])}</td>
                    </tr>
                  </GroupRows>
                ))}
                <GroupRows title={t("erp.dre.g.THIRD_PARTY")} lines={dre.lines.filter((l) => l.group === "THIRD_PARTY")} label={label} estimatedLabel={t("erp.dre.estimated")} muted />
              </tbody>
            </table>
          </CardContent>
        </Card>
      ) : null}

      {dre ? (
        <div className="space-y-1 text-xs text-muted-foreground">
          <p>{t("erp.dre.aiCost", { usd: dre.info.aiCostUsdEstimated.toFixed(4) })}</p>
          {dre.info.paymentFeesEstimated ? <p>{t("erp.dre.feesEstimatedNote")}</p> : null}
        </div>
      ) : null}

      {!closing ? (
        <Card>
          <CardContent className="space-y-2 p-4">
            <p className="text-xs text-muted-foreground">{t("erp.dre.closeHint")}</p>
            <Input placeholder={t("erp.dre.closeNotes")} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
            <Button
              disabled={busy}
              onClick={async () => {
                if (await send("POST", { period, notes: notes || null })) setNotes("");
              }}
            >
              {t("erp.dre.close")} {period}
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("erp.dre.history")}</CardTitle>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("erp.dre.noHistory")}</p>
          ) : (
            <ul className="divide-y text-sm">
              {history.map((h) => (
                <li key={h.id} className="space-y-1 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <strong>{h.period}</strong> · {t(`erp.dre.st.${h.status}` as TranslationKey)} · {new Date(h.closedAt).toLocaleString("pt-BR")}
                      <code className="ml-2 text-xs text-muted-foreground">{h.snapshotHash.slice(0, 12)}</code>
                    </span>
                    {h.status === "CLOSED" && reopen?.id !== h.id ? (
                      <Button size="sm" variant="outline" onClick={() => setReopen({ id: h.id, reason: "" })}>
                        {t("erp.dre.reopen")}
                      </Button>
                    ) : null}
                  </div>
                  {h.notes ? <p className="text-xs text-muted-foreground">{h.notes}</p> : null}
                  {h.reopenReason ? <p className="text-xs text-muted-foreground">{h.reopenReason}</p> : null}
                  {reopen?.id === h.id ? (
                    <div className="flex gap-2">
                      <Input autoFocus placeholder={t("erp.dre.reopenReason")} value={reopen.reason} onChange={(e) => setReopen({ ...reopen, reason: e.target.value })} />
                      <Button
                        size="sm"
                        disabled={busy || reopen.reason.trim().length < 10}
                        onClick={async () => {
                          if (await send("PATCH", reopen)) setReopen(null);
                        }}
                      >
                        {t("erp.dre.reopen")}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setReopen(null)}>✕</Button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function GroupRows({
  title,
  lines,
  label,
  estimatedLabel,
  muted,
  children,
}: {
  title: string;
  lines: Line[];
  label: (k: string) => string;
  estimatedLabel: string;
  muted?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <>
      <tr className="border-t">
        <td className="p-2 pt-4 text-xs font-semibold uppercase text-muted-foreground" colSpan={3}>{title}</td>
      </tr>
      {lines.map((l) => (
        <tr key={l.code} className={muted ? "text-muted-foreground" : ""}>
          <td className="p-2 font-mono text-xs">{l.code}</td>
          <td className="p-2">
            {label(l.key)}
            {l.estimated ? <span className="ml-2 text-xs text-muted-foreground">({estimatedLabel})</span> : null}
          </td>
          <td className="p-2 text-right tabular-nums">{brl(l.cents)}</td>
        </tr>
      ))}
      {children}
    </>
  );
}

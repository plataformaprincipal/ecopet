"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "@/providers/i18n-provider";
import type { TranslationKey } from "@/lib/i18n/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminPageHeader } from "./ui/admin-page-header";

type Facts = Record<string, string | number | boolean | null>;
type View = { status: string; summaryKey: string; detail?: string | null; facts: Facts; at: string };
type Stored = { status: string; message: string | null; metadata: (Facts & { summaryKey?: string }) | null; createdAt: string };

const TONE: Record<string, string> = {
  OK: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  WARN: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  ERROR: "bg-destructive/15 text-destructive",
  NOT_CONFIGURED: "bg-muted text-muted-foreground",
};

function fromStored(s: Stored): View {
  const { summaryKey, durationMs, ...facts } = s.metadata ?? {};
  const key = typeof summaryKey === "string" ? summaryKey : "exception";
  return {
    status: s.status,
    summaryKey: key,
    detail: key.startsWith("smoke.") || key === "exception" ? s.message : null,
    facts: { ...facts, durationMs: (durationMs as number | undefined) ?? null },
    at: s.createdAt,
  };
}

export function AdminItCenterPanel() {
  const { t } = useTranslation();
  const [ids, setIds] = useState<string[]>([]);
  const [views, setViews] = useState<Record<string, View>>({});
  const [history, setHistory] = useState<Record<string, Array<{ status: string; at: string }>>>({});
  const [running, setRunning] = useState<string | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/ti/centro", { credentials: "include" });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      setError(t("erp.apar.error", { code: json?.error?.code ?? "ERRO" }));
      return;
    }
    setIds(json.data.ids);
    setHistory(json.data.history);
    setViews(Object.fromEntries(Object.entries(json.data.latest as Record<string, Stored>).map(([k, v]) => [k, fromStored(v)])));
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function run(only?: string) {
    setRunning(only ?? "all");
    setError("");
    try {
      const res = await fetch("/api/admin/ti/centro", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(only ? { ids: [only] } : {}),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(t("erp.apar.error", { code: json?.error?.code ?? "ERRO" }));
        return;
      }
      await load();
    } finally {
      setRunning(null);
    }
  }

  return (
    <div className="space-y-4 p-6">
      <AdminPageHeader title={t("erp.it.title")} description={t("erp.it.description")} />
      <Button onClick={() => run()} disabled={running !== null}>
        {running === "all" ? t("erp.it.running") : t("erp.it.runAll")}
      </Button>
      {error ? <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p> : null}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {ids.map((id) => {
          const v = views[id];
          return (
            <Card key={id}>
              <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm">{t(`erp.it.c.${id}` as TranslationKey)}</CardTitle>
                {v ? <span className={`rounded px-2 py-0.5 text-xs font-medium ${TONE[v.status] ?? ""}`}>{t(`erp.it.st.${v.status}` as TranslationKey)}</span> : null}
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {v ? (
                  <>
                    <p>{t(`erp.it.s.${v.summaryKey}` as TranslationKey)}</p>
                    {v.detail ? <p className="text-xs text-muted-foreground">{v.detail}</p> : null}
                    <dl className="grid grid-cols-2 gap-x-2 text-xs">
                      {Object.entries(v.facts)
                        .filter(([, val]) => val !== null && val !== "")
                        .map(([k, val]) => (
                          <div key={k} className="contents">
                            <dt className="truncate text-muted-foreground">{k}</dt>
                            <dd className="truncate font-mono">{String(val)}</dd>
                          </div>
                        ))}
                    </dl>
                    <p className="text-xs text-muted-foreground">{t("erp.it.lastCheck", { date: new Date(v.at).toLocaleString("pt-BR") })}</p>
                    {history[id]?.length ? (
                      <p className="flex items-center gap-1 text-xs text-muted-foreground" aria-label={t("erp.it.history")}>
                        {history[id].slice(0, 10).reverse().map((h) => (
                          <span key={h.at} title={`${h.status} ${new Date(h.at).toLocaleString("pt-BR")}`} className={`inline-block h-2 w-2 rounded-full ${h.status === "OK" ? "bg-emerald-500" : h.status === "WARN" ? "bg-amber-500" : h.status === "ERROR" ? "bg-destructive" : "bg-muted-foreground/40"}`} />
                        ))}
                      </p>
                    ) : null}
                  </>
                ) : (
                  <p className="text-muted-foreground">{t("erp.it.never")}</p>
                )}
                <Button size="sm" variant="outline" disabled={running !== null} onClick={() => run(id)}>
                  {running === id ? t("erp.it.running") : t("erp.it.runOne")}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

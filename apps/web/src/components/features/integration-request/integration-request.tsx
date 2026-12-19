"use client";

import { useState } from "react";
import { CheckCircle2, Plug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { IntegrationArea } from "@/lib/integration-request";
import { localApi } from "@/lib/local-api.client";
import { useTranslation } from "@/providers/i18n-provider";

const FIELD = "w-full rounded-[var(--radius-input)] border border-[var(--ep-border)] bg-[var(--ep-bg)] px-3 py-2 text-sm text-[var(--ep-fg)]";

/** Botão e formulário de pedido de integração; a equipe responde com orçamento. */
export function IntegrationRequest({ area }: { area: IntegrationArea }) {
  const { t } = useTranslation();
  const [state, setState] = useState<"closed" | "open" | "sending" | "sent">("closed");
  const [form, setForm] = useState({ system: "", goal: "", contact: "", hasApi: "UNKNOWN" });
  const [error, setError] = useState("");
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    setError("");
    try {
      await localApi("/api/integration-requests", { method: "POST", body: JSON.stringify({ area, ...form }) });
      setState("sent");
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("integrationRequest.error"));
      setState("open");
    }
  }

  if (state === "sent") {
    return (
      <p role="status" className="flex items-start gap-2 rounded-[var(--radius-md)] border border-ecopet-green/30 bg-ecopet-green/5 p-4 text-sm">
        <CheckCircle2 className="h-5 w-5 shrink-0 text-ecopet-green" aria-hidden /> {t("integrationRequest.sent")}
      </p>
    );
  }
  if (state === "closed") {
    return (
      <Button onClick={() => setState("open")}>
        <Plug className="mr-2 h-4 w-4" aria-hidden /> {t(area === "ROBOTS" ? "integrationRequest.ctaRobots" : "integrationRequest.cta")}
      </Button>
    );
  }
  return (
    <form onSubmit={submit} className="max-w-xl space-y-3 rounded-[var(--radius-xl)] border border-[var(--ep-border)] bg-[var(--ep-bg-elevated)] p-5 text-left">
      <p className="text-sm text-[var(--ep-fg-muted)]">{t("integrationRequest.hint")}</p>
      <Input required minLength={2} maxLength={120} value={form.system} onChange={set("system")} placeholder={t("integrationRequest.system")} aria-label={t("integrationRequest.system")} />
      <textarea required minLength={10} maxLength={2000} rows={4} className={FIELD} value={form.goal} onChange={set("goal")} placeholder={t("integrationRequest.goal")} aria-label={t("integrationRequest.goal")} />
      <label className="block text-sm">
        <span className="mb-1 block">{t("integrationRequest.hasApi")}</span>
        <select className={FIELD} value={form.hasApi} onChange={set("hasApi")}>
          <option value="UNKNOWN">{t("integrationRequest.apiUnknown")}</option>
          <option value="YES">{t("integrationRequest.apiYes")}</option>
          <option value="NO">{t("integrationRequest.apiNo")}</option>
        </select>
      </label>
      <Input required minLength={8} maxLength={120} value={form.contact} onChange={set("contact")} placeholder={t("integrationRequest.contact")} aria-label={t("integrationRequest.contact")} />
      {error ? <p role="alert" className="text-sm text-ep-danger">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={state === "sending"}>{t(state === "sending" ? "integrationRequest.sending" : "integrationRequest.send")}</Button>
        <Button type="button" variant="ghost" onClick={() => setState("closed")}>{t("common.cancel")}</Button>
      </div>
    </form>
  );
}

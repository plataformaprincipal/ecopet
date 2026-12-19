"use client";

import { AppHeader } from "@/components/layouts/app-header";
import type { IntegrationArea } from "@/lib/integration-request";
import { useTranslation } from "@/providers/i18n-provider";
import { IntegrationRequest } from "./integration-request";

/** Página das áreas que só funcionam depois de integrar o sistema do cliente ou parceiro. */
export function IntegrationLanding({ area }: { area: Extract<IntegrationArea, "AGRO" | "ROBOTS"> }) {
  const { t } = useTranslation();
  const k = area === "AGRO" ? "agro" : "robots";
  return (
    <>
      <AppHeader title={t(`integrationRequest.${k}Title`)} />
      <main className="mx-auto w-full min-w-0 max-w-4xl flex-1 space-y-6 p-4 lg:p-8">
        <section className="space-y-3">
          <span className="inline-block rounded-full bg-ecopet-green/10 px-3 py-1 text-xs font-semibold text-ecopet-green">{t("integrationRequest.badge")}</span>
          <h1 className="font-display text-2xl font-bold text-[var(--ep-fg)]">{t(`integrationRequest.${k}Heading`)}</h1>
          <p className="text-[var(--ep-fg-muted)]">{t(`integrationRequest.${k}Text`)}</p>
        </section>
        <ul className="grid gap-3 sm:grid-cols-2">
          {([1, 2, 3, 4] as const).map((n) => (
            <li key={n} className="rounded-[var(--radius-md)] border border-[var(--ep-border)] bg-[var(--ep-bg-elevated)] p-4 text-sm">{t(`integrationRequest.${k}Item${n}`)}</li>
          ))}
        </ul>
        <IntegrationRequest area={area} />
      </main>
    </>
  );
}

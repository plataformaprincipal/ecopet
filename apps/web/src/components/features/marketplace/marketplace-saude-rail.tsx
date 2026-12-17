"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/providers/i18n-provider";
import type { TranslationKey } from "@/lib/i18n/types";

const CHIPS: Array<{ href: string; labelKey: TranslationKey }> = [
  { href: "/marketplace/saude/exames?group=consultas", labelKey: "mkt.saude.chipConsult" },
  { href: "/marketplace/servicos?group=health&category=vacinacao", labelKey: "mkt.saude.chipVaccine" },
  { href: "/marketplace/servicos?group=health&category=veterinario", labelKey: "mkt.saude.chipCheckup" },
  { href: "/marketplace/servicos?group=health&category=consultoria", labelKey: "mkt.saude.chipNutrition" },
  { href: "/marketplace/saude/exames?group=exames", labelKey: "mkt.saude.chipExams" },
  { href: "/marketplace/saude/exames?group=laudos", labelKey: "mkt.saude.chipReports" },
  { href: "/marketplace/saude/teleconsulta", labelKey: "mkt.saude.chipTele" },
  { href: "/marketplace/seguro", labelKey: "mkt.saude.chipInsurance" },
  { href: "/marketplace/entretenimento", labelKey: "mkt.saude.chipEntertainment" },
];

export function MarketplaceSaudeRail() {
  const { t } = useTranslation();
  return (
    <section className="space-y-4" data-testid="marketplace-saude-rail">
      <h2 className="text-xl font-semibold tracking-tight">{t("mkt.saude.title")}</h2>
      <p className="text-sm text-[var(--ep-fg-muted)]">{t("mkt.saude.subtitle")}</p>
      <div className="grid gap-4 md:grid-cols-2">
        <article className="rounded-[20px] border border-[var(--ep-border)] bg-[var(--ep-bg-elevated)] p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-ecopet-green">{t("mkt.saude.planEyebrow")}</p>
          <h3 className="mt-2 text-2xl font-semibold">{t("mkt.saude.planTitle")}</h3>
          <p className="mt-2 text-sm text-[var(--ep-fg-muted)]">{t("mkt.saude.planText")}</p>
          <Button asChild className="mt-4">
            <Link href="/marketplace/saude/planos">{t("mkt.saude.planCta")}</Link>
          </Button>
        </article>
        <article className="rounded-[20px] border border-[var(--ep-border)] bg-[var(--ep-bg-elevated)] p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-ecopet-green">{t("mkt.saude.teleEyebrow")}</p>
          <h3 className="mt-2 text-2xl font-semibold">{t("mkt.saude.teleTitle")}</h3>
          <p className="mt-2 text-sm text-[var(--ep-fg-muted)]">{t("mkt.saude.teleText")}</p>
          <Button asChild className="mt-4">
            <Link href="/marketplace/saude/teleconsulta">{t("mkt.saude.teleCta")}</Link>
          </Button>
        </article>
        <article className="rounded-[20px] border border-red-200 bg-red-50 p-5 dark:border-red-900 dark:bg-red-950/30">
          <p className="text-xs font-medium uppercase tracking-wide text-red-700 dark:text-red-300">{t("mkt.saude.emergencyEyebrow")}</p>
          <h3 className="mt-2 text-2xl font-semibold">{t("mkt.saude.emergencyTitle")}</h3>
          <p className="mt-2 text-sm">{t("mkt.saude.emergencyText")}</p>
          <Button asChild className="mt-4 bg-red-600 hover:bg-red-700">
            <Link href="/marketplace/emergencia">{t("mkt.saude.emergencyCta")}</Link>
          </Button>
        </article>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {CHIPS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="shrink-0 rounded-full border border-[var(--ep-border)] px-4 py-2 text-sm"
          >
            {t(item.labelKey)}
          </Link>
        ))}
      </div>
    </section>
  );
}

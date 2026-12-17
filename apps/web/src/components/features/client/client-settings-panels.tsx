"use client";

import { useTranslation } from "@/providers/i18n-provider";

import Link from "next/link";
import { Accessibility } from "lucide-react";
import { LanguageSelector } from "@/components/features/i18n/language-selector";

export function ClientAccessibilitySettings() {
  const { t } = useTranslation();
  return (
    <section className="rounded-2xl border border-zinc-200/80 bg-white p-5 dark:border-white/10 dark:bg-card">
      <div className="flex items-center gap-2">
        <Accessibility className="h-5 w-5 text-emerald-600" aria-hidden />
        <h3 className="font-medium text-zinc-900 dark:text-white">Acessibilidade</h3>
      </div>
      <p className="mt-2 text-sm text-zinc-500">
        {t("cli.clientSettingsPanels.contrasteFonteLibrasEOutras")}
      </p>
      <Link
        href="/configuracoes"
        className="mt-3 inline-block text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400"
      >
        {t("cli.clientSettingsPanels.abrirConfiguracoesDeAcessibilidade")}
      </Link>
    </section>
  );
}

export function ClientTranslationSettings() {
  const { t } = useTranslation();
  return (
    <section className="rounded-2xl border border-zinc-200/80 bg-white p-5 dark:border-white/10 dark:bg-card">
      <h3 className="font-medium text-zinc-900 dark:text-white">Idioma</h3>
      <p className="mt-1 text-sm text-zinc-500">{t("cli.clientSettingsPanels.escolhaOIdiomaDaInterface")}</p>
      <div className="mt-4">
        <LanguageSelector />
      </div>
    </section>
  );
}

"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { useEffect, useState } from "react";
import { GestorHeader } from "./gestor-header";
import { ExportButton } from "./export-button";
import { fetchGestorSection } from "@/lib/gestor/client-api";

export function GestorReportsPanel() {
  const { t } = useTranslation();
  const [meta, setMeta] = useState<{ types: { type: string }[] } | null>(null);

  useEffect(() => {
    fetchGestorSection("reports").then((d) => setMeta(d as { types: { type: string }[] }));
  }, []);

  return (
    <>
      <GestorHeader title={t("etc.gestorReportsPanel.relatorios")} description={t("etc.gestorReportsPanel.exportacaoCsvSobDemandaCom")} />
      <div className="space-y-4 p-6">
        <p className="text-sm text-muted-foreground">{t("etc.gestorReportsPanel.selecioneOTipoEExporte")}</p>
        <div className="flex flex-wrap gap-3">
          {(meta?.types ?? []).map((t) => (
            <ExportButton key={t.type} reportType={t.type} />
          ))}
        </div>
        <section className="mt-8">
          <h2 className="mb-2 text-sm font-semibold">{t("etc.gestorReportsPanel.integracoesBiFuturasNaoAtivas")}</h2>
          <p className="text-xs text-muted-foreground">
            {t("etc.gestorReportsPanel.metabasePosthogLookerStudioWebhooks")}
          </p>
        </section>
      </div>
    </>
  );
}

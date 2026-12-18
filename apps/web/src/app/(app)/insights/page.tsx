"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AppHeader } from "@/components/layouts/app-header";
import { EcoPetInsightsDashboard } from "@/components/features/ecosystem/insights/ecopet-insights-dashboard";

function InsightsContent() {
  const searchParams = useSearchParams();
  const scope = (searchParams.get("scope") as "network" | "partner" | "client" | "ngo") ?? "network";
  return <EcoPetInsightsDashboard scope={scope} />;
}

export default function InsightsPage() {
  const { t } = useTranslation();
  return (
    <>
      <AppHeader title={t("etc.page.metricasInsights")} />
      <main className="mx-auto max-w-7xl flex-1 p-4 lg:p-6">
        <Suspense fallback={<div className="animate-pulse h-96 rounded-2xl bg-ecopet-gray/10" />}>
          <InsightsContent />
        </Suspense>
      </main>
    </>
  );
}

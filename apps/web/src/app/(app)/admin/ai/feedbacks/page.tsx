"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { AIEmptyState } from "@/components/features/ai/ai-empty-state";

export default function AdminAiFeedbacksPage() {
  const { t } = useTranslation();
  return (
    <div className="p-6">
      <h2 className="text-lg font-semibold">Feedbacks</h2>
      <p className="text-sm text-muted-foreground">{t("adm.page.avaliacoesDeConversasERespostas")}</p>
      <div className="mt-4">
        <AIEmptyState
          title={t("adm.page.nenhumFeedback")}
          description={t("adm.page.feedbacksSeraoColetadosAposIntegracao")}
        />
      </div>
    </div>
  );
}

"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { ClientPageHeader } from "../client-page-header";
import { ClientAssistantChat } from "../assistant/client-assistant-chat";

export function ClientAssistentePage() {
  const { t } = useTranslation();
  return (
    <div className="space-y-6">
      <ClientPageHeader
        title="Assistente Inteligente"
        description={t("cli.clientAssistentePage.pergunteSobreSaudeRotinaProdutos")}
      />
      <ClientAssistantChat />
    </div>
  );
}

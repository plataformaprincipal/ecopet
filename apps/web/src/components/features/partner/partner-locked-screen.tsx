"use client";

import { useTranslation } from "@/providers/i18n-provider";

import Link from "next/link";
import { Lock } from "lucide-react";
import { PartnerEmptyState } from "./partner-empty-state";

export function PartnerLockedScreen() {
  const { t } = useTranslation();
  return (
    <PartnerEmptyState
      icon={Lock}
      title={t("pnl.partnerLockedScreen.recursoDisponivelAposAprovacao")}
      description={t("pnl.partnerLockedScreen.completeSeuCadastroEAguarde")}
      actionLabel="Ir para Perfil e Gestão"
      actionHref="/parceiro/perfil-gestao"
    />
  );
}

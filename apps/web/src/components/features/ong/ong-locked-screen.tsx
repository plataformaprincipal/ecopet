"use client";

import { useTranslation } from "@/providers/i18n-provider";

import Link from "next/link";
import { Lock } from "lucide-react";
import type { OngAccessLevel } from "@/lib/ong/access";
import { OngEmptyState } from "./ong-empty-state";

type OngLockedScreenProps = {
  accessLevel: OngAccessLevel;
};

export function OngLockedScreen({ accessLevel }: OngLockedScreenProps) {
  const { t } = useTranslation();
  const description =
    accessLevel === "blocked"
      ? "Sua conta está suspensa ou foi recusada. Acesse Perfil e Gestão para mais informações."
      : "Complete seu cadastro e aguarde a análise da equipe EccoPet para acessar esta área.";

  return (
    <OngEmptyState
      icon={Lock}
      title={t("pnl.ongLockedScreen.recursoIndisponivel")}
      description={description}
      actionLabel="Ir para Perfil e Gestão"
      actionHref="/ong/perfil-gestao"
    />
  );
}

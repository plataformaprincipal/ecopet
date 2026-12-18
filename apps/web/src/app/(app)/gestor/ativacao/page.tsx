"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { CreateMasterAdminForm } from "@/components/features/gestor/create-master-admin-form";
import { GestorPageHeader } from "@/components/features/gestor/gestor-shell";

export default function GestorAtivacaoPage() {
  const { t } = useTranslation();
  return (
    <>
      <GestorPageHeader
        title={t("etc.page.ativacaoDoSistemaEccopet")}
        description={t("etc.page.etapaUnicaDeBootstrapCrie")}
      />
      <CreateMasterAdminForm />
    </>
  );
}

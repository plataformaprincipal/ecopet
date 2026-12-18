"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { ErpAssistantDrawer } from "@/components/features/admin/erp/erp-assistant-drawer";
import { AdminPageHeader } from "@/components/features/admin/ui/admin-page-header";

export function AdminAssistantPage() {
  const { t } = useTranslation();
  return (
    <>
      <AdminPageHeader
        title="Assistente Executivo IA"
        description={t("adm.adminAssistantPage.copilotoAdministrativoPerguntasRespondidasCom")}
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Assistente IA" }]}
      />
      <div className="p-6">
        <p className="mb-4 text-sm text-muted-foreground">
          {t("adm.adminAssistantPage.useOAssistenteNoCanto")}
        </p>
        <ErpAssistantDrawer />
      </div>
    </>
  );
}

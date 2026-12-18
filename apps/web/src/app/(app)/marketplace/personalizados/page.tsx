"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { MarketplacePageWrapper } from "@/components/features/marketplace/marketplace-page-wrapper";
import { CustomServiceForm } from "@/components/features/marketplace/custom-service-form";

export default function PersonalizadosPage() {
  const { t } = useTranslation();
  return (
    <MarketplacePageWrapper title={t("etc.page.servicosPersonalizados")}>
      <CustomServiceForm />
    </MarketplacePageWrapper>
  );
}

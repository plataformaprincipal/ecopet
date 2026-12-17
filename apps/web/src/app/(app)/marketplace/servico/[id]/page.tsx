"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { useParams } from "next/navigation";
import { MarketplacePageWrapper } from "@/components/features/marketplace/marketplace-page-wrapper";
import { ServiceDetailContent } from "@/components/features/marketplace/service-detail-content";

export default function ServicoPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  return (
    <MarketplacePageWrapper title={t("etc.page.servico")} className="mx-auto max-w-6xl flex-1 p-4 lg:p-8">
      <ServiceDetailContent id={id as string} />
    </MarketplacePageWrapper>
  );
}

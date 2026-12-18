"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { AgroPageWrapper } from "@/components/features/agro/agro-page-wrapper";
import { AgroProductionContent } from "@/components/features/agro/agro-sections-content";

export default function Page() {
  const { t } = useTranslation();
  return <AgroPageWrapper title={t("etc.page.producao")}><AgroProductionContent /></AgroPageWrapper>;
}

"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { AgroPageWrapper } from "@/components/features/agro/agro-page-wrapper";
import { AgroMachinesContent } from "@/components/features/agro/agro-sections-content";

export default function Page() {
  const { t } = useTranslation();
  return <AgroPageWrapper title={t("etc.page.maquinas")}><AgroMachinesContent /></AgroPageWrapper>;
}

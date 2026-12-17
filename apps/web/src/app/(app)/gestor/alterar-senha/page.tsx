"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { GestorChangePasswordForm } from "@/components/features/gestor/gestor-change-password";
import { GestorPageHeader } from "@/components/features/gestor/gestor-shell";

export default function GestorChangePasswordPage() {
  const { t } = useTranslation();
  return (
    <>
      <GestorPageHeader
        title={t("etc.page.primeiroAcessoSeguranca")}
        description={t("etc.page.definaSuaNovaSenhaPara")}
      />
      <GestorChangePasswordForm />
    </>
  );
}

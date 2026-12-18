import { T } from "@/components/shared/i18n/t";
import type { Metadata } from "next";
import { LegalPageLayout } from "@/components/shared/legal/legal-page-layout";
import { CLIENT_PRIVACY_SECTIONS } from "@/lib/legal/client-privacy-content";

export const metadata: Metadata = {
  title: "Política de Privacidade do Cliente EccoPet",
  description: "Política de Privacidade exclusiva para Clientes da plataforma EccoPet.",
};

export default function ClientLegalPrivacyPage() {
  return (
    <LegalPageLayout
      title={<T k="etc.page.politicaDePrivacidadeDoCliente" />}
      updatedAt="17 de junho de 2026"
      sections={CLIENT_PRIVACY_SECTIONS}
    />
  );
}

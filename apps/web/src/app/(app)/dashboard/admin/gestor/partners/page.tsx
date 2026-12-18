import { T } from "@/components/shared/i18n/t";
import { GestorSectionPanel } from "@/components/features/gestor-admin/gestor-section-panel";

export default function GestorPartnersPage() {
  return (
    <GestorSectionPanel
      title={<T k="etc.page.parceiros" />}
      description={<T k="etc.page.cnpjMascaradoAprovacaoDetalhadaEm" />}
      endpoint="partners"
      exportType="partners"
    />
  );
}

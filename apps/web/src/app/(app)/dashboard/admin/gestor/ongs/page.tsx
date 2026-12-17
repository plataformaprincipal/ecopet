import { T } from "@/components/shared/i18n/t";
import { GestorSectionPanel } from "@/components/features/gestor-admin/gestor-section-panel";

export default function GestorOngsPage() {
  return (
    <GestorSectionPanel
      title="ONGs"
      description={<T k="etc.page.metricasEInteracoesReaisDas" />}
      endpoint="ongs"
      exportType="ongs"
    />
  );
}

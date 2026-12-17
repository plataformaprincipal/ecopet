import { T } from "@/components/shared/i18n/t";
import { GestorSectionPanel } from "@/components/features/gestor-admin/gestor-section-panel";

export default function GestorUsersPage() {
  return (
    <GestorSectionPanel
      title={<T k="etc.page.usuarios" />}
      description={<T k="etc.page.listagemComCpfMascaradoSem" />}
      endpoint="users"
      exportType="users"
    />
  );
}

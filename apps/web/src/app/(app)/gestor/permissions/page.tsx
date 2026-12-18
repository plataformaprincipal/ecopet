import { T } from "@/components/shared/i18n/t";
import { GestorPermissionsPanel } from "@/components/features/gestor/gestor-permissions";
import { GestorPageHeader } from "@/components/features/gestor/gestor-shell";

export default function GestorPermissionsPage() {
  return (
    <>
      <GestorPageHeader title={<T k="etc.page.permissoesAcessos" />} description={<T k="etc.page.rbacCompletoCargosDepartamentosE" />} />
      <GestorPermissionsPanel />
    </>
  );
}

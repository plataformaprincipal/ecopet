import { T } from "@/components/shared/i18n/t";
import { GestorDashboard } from "@/components/features/gestor/gestor-dashboard";
import { GestorPageHeader } from "@/components/features/gestor/gestor-shell";

export default function GestorHomePage() {
  return (
    <>
      <GestorPageHeader
        title="Dashboard Executivo"
        description={<T k="etc.page.visaoGeralDaPlataformaEccopet" />}
      />
      <GestorDashboard />
    </>
  );
}

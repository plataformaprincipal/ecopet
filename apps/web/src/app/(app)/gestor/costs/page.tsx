import { T } from "@/components/shared/i18n/t";
import { GestorPageHeader } from "@/components/features/gestor/gestor-shell";
import { CostCenterPanel } from "@/components/features/platform/gestor-centers";

export default function GestorCostsPage() {
  return (
    <>
      <GestorPageHeader title={<T k="etc.page.centralDeCustos" />} description={<T k="etc.page.iaApisEMailStorage" />} />
      <CostCenterPanel />
    </>
  );
}

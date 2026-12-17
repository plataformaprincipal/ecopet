import { T } from "@/components/shared/i18n/t";
import { GestorPageHeader } from "@/components/features/gestor/gestor-shell";
import { FeatureManagementPanel } from "@/components/features/platform/gestor-centers";

export default function GestorFeaturesPage() {
  return (
    <>
      <GestorPageHeader title="Feature Management" description={<T k="etc.page.ativarDesativarModulosGlobalmenteSem" />} />
      <FeatureManagementPanel />
    </>
  );
}

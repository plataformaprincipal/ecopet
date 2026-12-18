import { T } from "@/components/shared/i18n/t";
import { GestorPageHeader } from "@/components/features/gestor/gestor-shell";
import { IntelligencePanel } from "@/components/features/platform/gestor-centers";

export default function GestorIntelligencePage() {
  return (
    <>
      <GestorPageHeader title="EccoPet Intelligence" description={<T k="etc.page.iaCorporativaInsightsRiscosFraudes" />} />
      <IntelligencePanel scope="GESTOR" />
    </>
  );
}

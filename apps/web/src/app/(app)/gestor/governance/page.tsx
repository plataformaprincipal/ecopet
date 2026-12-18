import { T } from "@/components/shared/i18n/t";
import { GestorPageHeader } from "@/components/features/gestor/gestor-shell";
import { GovernancePanel } from "@/components/features/platform/gestor-centers";

export default function GestorGovernancePage() {
  return (
    <>
      <GestorPageHeader title={<T k="etc.page.governancaCompliance" />} description={<T k="etc.page.lgpdCorporativaMultiorganizacaoERetencao" />} />
      <GovernancePanel />
    </>
  );
}

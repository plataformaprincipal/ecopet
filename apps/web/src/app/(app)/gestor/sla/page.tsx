import { T } from "@/components/shared/i18n/t";
import { GestorPageHeader } from "@/components/features/gestor/gestor-shell";
import { SlaCenterPanel } from "@/components/features/platform/gestor-centers";

export default function GestorSlaPage() {
  return (
    <>
      <GestorPageHeader title="SLA Center" description={<T k="etc.page.suporteDenunciasChatsAdocoesE" />} />
      <SlaCenterPanel />
    </>
  );
}

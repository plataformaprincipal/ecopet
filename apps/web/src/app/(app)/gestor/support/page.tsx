import { T } from "@/components/shared/i18n/t";
import { GestorSupportPanel } from "@/components/features/gestor/gestor-support";
import { GestorPageHeader } from "@/components/features/gestor/gestor-shell";

export default function GestorSupportPage() {
  return (
    <>
      <GestorPageHeader title="Suporte & Tickets" description={<T k="etc.page.centralUnicaClienteEccopetParceiro" />} />
      <GestorSupportPanel />
    </>
  );
}

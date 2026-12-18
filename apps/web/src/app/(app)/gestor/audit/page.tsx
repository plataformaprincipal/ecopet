import { T } from "@/components/shared/i18n/t";
import { GestorAuditPanel } from "@/components/features/gestor/gestor-audit";
import { GestorPageHeader } from "@/components/features/gestor/gestor-shell";

export default function GestorAuditPage() {
  return (
    <>
      <GestorPageHeader title="Auditoria & Logs" description={<T k="etc.page.rastreamentoCompletoDeAcoesNa" />} />
      <GestorAuditPanel />
    </>
  );
}

import { T } from "@/components/shared/i18n/t";
import { GestorApprovalsPanel } from "@/components/features/gestor/gestor-approvals";
import { GestorPageHeader } from "@/components/features/gestor/gestor-shell";

export default function GestorApprovalsPage() {
  return (
    <>
      <GestorPageHeader title={<T k="etc.page.cadastroAprovacoes" />} description={<T k="etc.page.clientesParceirosOngsProdutosE" />} />
      <GestorApprovalsPanel />
    </>
  );
}

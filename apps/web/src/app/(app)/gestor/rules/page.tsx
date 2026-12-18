import { T } from "@/components/shared/i18n/t";
import { GestorPageHeader } from "@/components/features/gestor/gestor-shell";
import { RulesEnginePanel } from "@/components/features/platform/gestor-centers";

export default function GestorRulesPage() {
  return (
    <>
      <GestorPageHeader title={<T k="etc.page.motorDeRegras" />} description={<T k="etc.page.regrasSeEntaoPorCliente" />} />
      <RulesEnginePanel />
    </>
  );
}

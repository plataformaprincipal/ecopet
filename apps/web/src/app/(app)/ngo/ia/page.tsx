import { T } from "@/components/shared/i18n/t";
import { Suspense } from "react";
import { NgoIaErpPage } from "@/components/features/ong/erp/ngo-ia-erp-page";

/** ERP operacional da ONG — não substitui o módulo EccoPet AI em /ngo/eccopet. */
export default function NgoIaPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-[var(--ep-fg-muted)]"><T k="etc.page.carregandoIa" /></p>}>
      <NgoIaErpPage />
    </Suspense>
  );
}

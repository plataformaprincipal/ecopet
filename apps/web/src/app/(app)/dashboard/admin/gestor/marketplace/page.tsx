import { T } from "@/components/shared/i18n/t";
import { GestorSectionPanel } from "@/components/features/gestor-admin/gestor-section-panel";

export default function GestorMarketplacePage() {
  return (
    <GestorSectionPanel
      title="Marketplace"
      description={<T k="etc.page.produtosServicosEPedidosVolume" />}
      endpoint="marketplace"
      showFilters={false}
    />
  );
}

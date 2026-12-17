import { T } from "@/components/shared/i18n/t";
import { RoleDashboard } from "@/components/features/dashboard/role-dashboard";

export default function SellerDashboardPage() {
  return (
    <RoleDashboard
      title="Dashboard Seller"
      description={<T k="etc.page.pedidosCatalogoEntregasEPoliticas" />}
      actions={[
        { href: "/marketplace", label: "Ver loja" },
        { href: "/configuracoes", label: "Configurações" },
      ]}
    />
  );
}

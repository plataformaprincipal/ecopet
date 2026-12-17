import { T } from "@/components/shared/i18n/t";
import { RoleDashboard } from "@/components/features/dashboard/role-dashboard";

export default function PetshopDashboardPage() {
  return (
    <RoleDashboard
      title={<T k="etc.page.dashboardPetShop" />}
      description={<T k="etc.page.produtosServicosEstoqueEHorarios" />}
      actions={[
        { href: "/marketplace", label: "Marketplace" },
        { href: "/configuracoes", label: "Configurações" },
      ]}
    />
  );
}

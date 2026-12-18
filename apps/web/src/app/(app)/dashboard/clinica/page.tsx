import { T } from "@/components/shared/i18n/t";
import { RoleDashboard } from "@/components/features/dashboard/role-dashboard";

export default function ClinicaDashboardPage() {
  return (
    <RoleDashboard
      title={<T k="etc.page.dashboardClinica" />}
      description={<T k="etc.page.equipeServicosEmergenciasEHorarios" />}
      actions={[
        { href: "/clinicas", label: "Ver clínicas" },
        { href: "/configuracoes", label: "Configurações" },
      ]}
    />
  );
}

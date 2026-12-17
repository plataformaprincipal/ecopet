import { T } from "@/components/shared/i18n/t";
import { RoleDashboard } from "@/components/features/dashboard/role-dashboard";

export default function PrestadorDashboardPage() {
  return (
    <RoleDashboard
      title="Dashboard Prestador"
      description={<T k="etc.page.servicosAgendaAreaDeAtendimento" />}
      actions={[
        { href: "/marketplace", label: "Serviços" },
        { href: "/configuracoes", label: "Configurações" },
      ]}
    />
  );
}

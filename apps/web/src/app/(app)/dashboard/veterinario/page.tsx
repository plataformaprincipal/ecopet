import { T } from "@/components/shared/i18n/t";
import { RoleDashboard } from "@/components/features/dashboard/role-dashboard";

export default function VeterinarioDashboardPage() {
  return (
    <RoleDashboard
      title={<T k="etc.page.dashboardVeterinario" />}
      description={<T k="etc.page.agendaTeleatendimentoProntuariosEConsultas" />}
      actions={[
        { href: "/clinica/teleconsulta", label: "Teleconsulta e laudos" },
        { href: "/chat", label: "Mensagens" },
        { href: "/configuracoes", label: "Configurações" },
      ]}
    />
  );
}

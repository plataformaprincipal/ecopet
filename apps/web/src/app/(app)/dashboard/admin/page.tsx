import { T } from "@/components/shared/i18n/t";
import { redirect } from "next/navigation";
import { UserRole } from "@prisma/client";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { dashboardPathForRole } from "@/lib/auth/dashboard";
import { FoundationRolePanel } from "@/components/features/foundation/role-panel";
import { Button } from "@/components/ui/button";

export default async function AdminDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/dashboard/admin");
  if (user.role !== UserRole.ADMIN) redirect(dashboardPathForRole(user.role));

  return (
    <main className="min-h-screen bg-gray-50 py-8">
      <div className="mx-auto max-w-2xl space-y-4 p-6">
        <FoundationRolePanel
          user={user}
          title="Painel Administrativo"
          description={<T k="etc.page.areaDeAdministracaoDaPlataforma" />}
        />
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/dashboard/admin/gestor">Gestor EccoPet (BI)</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard/admin/gestor/reports"><T k="etc.page.relatorios" /></Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard/admin/gestor/overview">BI</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard/admin/gestor/audit">Auditoria</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard/admin/privacy-requests">LGPD</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard/admin/accounts"><T k="etc.page.aprovacaoDeContas" /></Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard/admin/integrations"><T k="etc.page.integracoes2" /></Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard/admin/audit-logs"><T k="etc.page.historicoDeAuditoria" /></Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/gestor">Console gestor (legado)</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}

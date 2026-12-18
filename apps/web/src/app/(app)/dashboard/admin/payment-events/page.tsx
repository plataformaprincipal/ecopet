import { T } from "@/components/shared/i18n/t";
import { redirect } from "next/navigation";
import Link from "next/link";
import { UserRole } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { dashboardPathForRole } from "@/lib/auth/dashboard";
import { AdminPaymentEventsPanel } from "@/components/features/admin/payments-panels";

export default async function AdminPaymentEventsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/dashboard/admin/payment-events");
  if (user.role !== UserRole.ADMIN) redirect(dashboardPathForRole(user.role));

  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="mb-4 text-2xl font-semibold"><T k="etc.page.eventosDePagamento" /></h1>
      <AdminPaymentEventsPanel />
      <Link href="/dashboard/admin/integrations" className="mt-4 inline-block text-sm underline"><T k="etc.page.integracoes3" /></Link>
    </main>
  );
}

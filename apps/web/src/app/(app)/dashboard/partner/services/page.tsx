import { T } from "@/components/shared/i18n/t";
import { redirect } from "next/navigation";
import { UserRole } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { dashboardPathForRole } from "@/lib/auth/dashboard";
import Link from "next/link";
import { PartnerServicesPanel } from "@/components/features/foundation/partner-services-panel";

export default async function PartnerServicesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/dashboard/partner/services");
  if (user.role !== UserRole.PARTNER) redirect(dashboardPathForRole(user.role));
  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="mb-4 text-2xl font-semibold"><T k="etc.page.meusServicos" /></h1>
      <PartnerServicesPanel />
      <Link href="/dashboard/partner" className="mt-4 inline-block text-sm underline"><T k="etc.page.voltar2" /></Link>
    </main>
  );
}

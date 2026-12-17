import { T } from "@/components/shared/i18n/t";
import { redirect } from "next/navigation";
import Link from "next/link";
import { UserRole } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { dashboardPathForRole } from "@/lib/auth/dashboard";
import { AdminProductsPanel } from "@/components/features/marketplace/orders-panels";

export default async function AdminProductsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/dashboard/admin/products");
  if (user.role !== UserRole.ADMIN) redirect(dashboardPathForRole(user.role));
  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="mb-4 text-2xl font-semibold"><T k="etc.page.moderacaoDeProdutos" /></h1>
      <AdminProductsPanel />
      <Link href="/dashboard/admin" className="mt-4 inline-block text-sm underline"><T k="etc.page.voltar5" /></Link>
    </main>
  );
}

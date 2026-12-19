import { redirect } from "next/navigation";
import { UserRole } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { dashboardPathForRole } from "@/lib/auth/dashboard";

/** Atalho: cada papel tem a própria tela de pedidos. */
export default async function PedidosPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/pedidos");
  if (user.role === UserRole.CLIENT) redirect("/cliente/pedidos");
  if (user.role === UserRole.PARTNER) redirect("/partner/orders");
  redirect(dashboardPathForRole(user.role));
}

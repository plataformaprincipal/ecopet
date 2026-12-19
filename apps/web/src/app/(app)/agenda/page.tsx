import { redirect } from "next/navigation";
import { UserRole } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { dashboardPathForRole } from "@/lib/auth/dashboard";

/** Atalho: cada papel tem a própria agenda. */
export default async function AgendaPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/agenda");
  if (user.role === UserRole.CLIENT) redirect("/cliente/agenda");
  if (user.role === UserRole.PARTNER) redirect("/partner/appointments");
  redirect(dashboardPathForRole(user.role));
}

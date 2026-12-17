import { T } from "@/components/shared/i18n/t";
import { redirect } from "next/navigation";
import { UserRole } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { dashboardPathForRole } from "@/lib/auth/dashboard";
import { ClientPetResourcePanel } from "@/components/features/foundation/client-pet-forms-panel";
import { PetHealthProfilePanel } from "@/components/features/ai-commerce/health-profile";

export default async function ClientPetHealthPage({
  params,
}: {
  params: Promise<{ petId: string }>;
}) {
  const { petId } = await params;
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/dashboard/client/pets");
  if (user.role !== UserRole.CLIENT) redirect(dashboardPathForRole(user.role));
  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="mb-4 text-2xl font-semibold"><T k="etc.page.historicoDeSaude" /></h1>
      <ClientPetResourcePanel resource="health" />
      <div className="mt-8">
        <PetHealthProfilePanel petId={petId} />
      </div>
    </main>
  );
}

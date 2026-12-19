import { OfferStore } from "@/components/features/offers/offer-store";
import { ProtectionWorkspace } from "@/components/features/commerce/protection-workspace";
import { T } from "@/components/shared/i18n/t";
import { AppHeader } from "@/components/layouts/app-header";
import { getCurrentUser } from "@/lib/auth";

export const metadata = { title: "Planos de saúde pet | EccoPet" };

export default async function PlanosSaudePage() {
  const user = await getCurrentUser().catch(() => null);
  return (
    <>
      <AppHeader title={<T k="etc.page.planosDeSaudePet" />} />
      <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 space-y-6 p-4 lg:p-8">
        <OfferStore families={["CAR"]} title="offers.family.CAR" subtitle="offers.partnerSubtitle" />
        {user && <ProtectionWorkspace />}
      </main>
    </>
  );
}

import { T } from "@/components/shared/i18n/t";
import { AppHeader } from "@/components/layouts/app-header";
import { OfferStore } from "@/components/features/offers/offer-store";

export default function Page() {
  return (
    <>
      <AppHeader title={<T k="offers.storeTitle" />} />
      <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 space-y-10 p-4 lg:p-8">
        <OfferStore filterable title="offers.storeTitle" subtitle="offers.storeSubtitle" />
      </main>
    </>
  );
}

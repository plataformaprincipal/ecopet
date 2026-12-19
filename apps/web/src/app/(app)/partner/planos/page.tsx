import { T } from "@/components/shared/i18n/t";
import { AppHeader } from "@/components/layouts/app-header";
import { OfferStore } from "@/components/features/offers/offer-store";

export default function Page() {
  return (
    <>
      <AppHeader title={<T k="offers.proPlansTitle" />} />
      <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 space-y-10 p-4 lg:p-8">
        <OfferStore families={["SUB"]} audience="PARTNER" title="offers.proPlansTitle" subtitle="offers.plansSubtitle" />
        <OfferStore families={["BIZ", "APX"]} title="offers.family.BIZ" hideWhenEmpty />
      </main>
    </>
  );
}

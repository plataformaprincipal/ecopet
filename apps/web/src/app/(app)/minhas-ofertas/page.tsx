import { T } from "@/components/shared/i18n/t";
import { AppHeader } from "@/components/layouts/app-header";
import { MyOffers } from "@/components/features/offers/my-offers";

export default function Page() {
  return (
    <>
      <AppHeader title={<T k="offers.mine.title" />} />
      <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 space-y-10 p-4 lg:p-8">
        <MyOffers />
      </main>
    </>
  );
}

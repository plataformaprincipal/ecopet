import { T } from "@/components/shared/i18n/t";
import { AppHeader } from "@/components/layouts/app-header";
import { OfferWorkspace } from "@/components/features/offers/offer-workspace";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <>
      <AppHeader title={<T k="offers.mine.title" />} />
      <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 space-y-10 p-4 lg:p-8">
        <OfferWorkspace id={id} />
      </main>
    </>
  );
}

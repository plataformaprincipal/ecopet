import { T } from "@/components/shared/i18n/t";
import { AppHeader } from "@/components/layouts/app-header";
import { CatalogOfferGrid } from "@/components/features/commerce/catalog-offer-grid";
import { EntertainmentWaitlist } from "@/components/features/commerce/entertainment-waitlist";
import Link from "next/link";

export const metadata = { title: "Plano de Entretenimento Pet | EccoPet" };

export default function EntretenimentoPage() {
  return (
    <>
      <AppHeader title={<T k="etc.page.entretenimentoPet" />} />
      <main className="mx-auto max-w-6xl flex-1 space-y-6 p-4 lg:p-8">
        <p className="text-sm text-muted-foreground">
          <T k="etc.page.naoHaSkuPrecoOficial" />
        </p>
        <div className="flex flex-wrap gap-3 text-sm">
          <Link className="rounded-full border px-4 py-2" href="/cliente/gamificacao">
            <T k="etc.page.gamificacao" />
          </Link>
          <Link className="rounded-full border px-4 py-2" href="/cliente/rewards">
            Rewards
          </Link>
          <Link className="rounded-full border px-4 py-2" href="/cliente/explorar">
            <T k="etc.page.experiencias" />
          </Link>
        </div>
        <EntertainmentWaitlist />
        <CatalogOfferGrid
          family="ENTERTAINMENT"
          title={<T k="etc.page.planoDeEntretenimento" />}
          subtitle="DRAFT / PRICE_PENDING. Contratação bloqueada até preço oficial."
        />
      </main>
    </>
  );
}

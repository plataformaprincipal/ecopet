import { T } from "@/components/shared/i18n/t";
import Link from "next/link";
import { PublicServicesList } from "@/components/features/marketplace/public-services-list";

export default function ServicosPage() {
  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="mb-2 text-2xl font-semibold"><T k="etc.page.servicosParaPets" /></h1>
      <p className="mb-4 text-sm text-muted-foreground"><T k="etc.page.encontreServicosReaisCadastradosPor" /></p>
      <PublicServicesList />
      <div className="mt-4 flex gap-3 text-sm">
        <Link href="/produtos" className="underline"><T k="etc.page.verProdutos" /></Link>
        <Link href="/" className="underline"><T k="etc.page.inicio" /></Link>
      </div>
    </main>
  );
}

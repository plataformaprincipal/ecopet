import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EcoPetLogo } from "@/components/shared/brand/ecopet-logo";
import { T } from "@/components/shared/i18n/t";
import { getCurrentUser } from "@/lib/auth";
import { loadPage } from "@/lib/offers/pages";

export const dynamic = "force-dynamic";
/** Página compartilhada por link: fora dos buscadores. */
export const metadata: Metadata = { title: "EccoPet", robots: { index: false, follow: false } };

export default async function SharedPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser().catch(() => null);
  const page = await loadPage(id, user?.id ?? null);
  if (!page) notFound();
  const { input, pet } = page;
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border px-6 py-4"><EcoPetLogo href="/" size="sm" showText /></header>
      <main className="mx-auto max-w-3xl space-y-6 p-5">
        {pet ? (
          <div className="space-y-4 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {pet.photo?.startsWith("https://") && <img src={pet.photo} alt={pet.name} className="mx-auto h-56 w-56 rounded-full object-cover" />}
            <h1 className="font-display text-3xl font-bold">{pet.name}</h1>
            {pet.isLost && <p className="font-semibold text-ep-danger"><T k="offers.page.lost" /></p>}
            {input.message && <p className="whitespace-pre-wrap">{input.message}</p>}
            <p className="text-lg"><T k="offers.page.contact" />: <strong>{input.contact}</strong></p>
          </div>
        ) : (
          <>
            <h1 className="font-display text-3xl font-bold">{input.title}</h1>
            {input.dates && <p className="text-muted-foreground">{input.dates}</p>}
            {input.body && <p className="whitespace-pre-wrap leading-relaxed">{input.body}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              {page.files.map((f) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={f.id} src={`/api/offers/media/${f.id}`} alt="" className="w-full rounded-[var(--radius-md)]" />
              ))}
            </div>
            {input.contact && <p><T k="offers.page.contact" />: <strong>{input.contact}</strong></p>}
            <p className="flex flex-wrap gap-4">
              {input.linkUrl && <a className="text-ecopet-green underline" href={input.linkUrl} target="_blank" rel="noopener noreferrer nofollow"><T k="offers.page.visit" /></a>}
              {page.sku === "SOC-07" && <a className="text-ecopet-green underline" href={`/lojas/${page.ownerId}`}><T k="offers.page.catalog" /></a>}
            </p>
          </>
        )}
      </main>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { T } from "@/components/shared/i18n/t";
import { CityInterestForm } from "@/components/features/local/city-interest-form";
import { cityPath, findCity, statePath } from "@/lib/geo/br-locations";
import { getCityDirectory } from "@/lib/geo/local-directory";
import { SITE_URL } from "@/lib/seo/site-url";

/** Renderizadas sob demanda e guardadas por 1 h (267 cidades não pesam no build). */
export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ uf: string; cidade: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { uf, cidade } = await params;
  const match = findCity(uf, cidade);
  if (!match) return {};
  const { state, city } = match;
  return {
    title: `Pet shop, veterinário e adoção em ${city} - ${state.uf}`,
    description: `Pet shops, clínicas veterinárias, banho e tosa, ONGs e adoção de cães e gatos em ${city}, ${state.name}. Compre, agende e tire dúvidas com a EccoPet AI.`,
    alternates: { canonical: `${SITE_URL}${cityPath(state, city)}` },
    openGraph: {
      title: `EccoPet em ${city} - ${state.uf}`,
      description: `Tudo para a vida do seu pet em ${city}.`,
      url: `${SITE_URL}${cityPath(state, city)}`,
    },
  };
}

export default async function CidadePage({ params }: Props) {
  const { uf, cidade } = await params;
  const match = findCity(uf, cidade);
  if (!match || uf !== match.state.uf.toLowerCase()) notFound();
  const { state, city } = match;
  const dir = await getCityDirectory(state.uf, city);
  const marketplaceHref = `/marketplace?city=${encodeURIComponent(city)}&state=${state.uf}`;
  const neighbors = state.cities.filter((c) => c !== city);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Brasil", item: `${SITE_URL}/cidades` },
        { "@type": "ListItem", position: 2, name: state.name, item: `${SITE_URL}${statePath(state)}` },
        { "@type": "ListItem", position: 3, name: city, item: `${SITE_URL}${cityPath(state, city)}` },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: `EccoPet em ${city} - ${state.uf}`,
      url: `${SITE_URL}${cityPath(state, city)}`,
      about: { "@type": "City", name: city, containedInPlace: { "@type": "State", name: state.name } },
    },
  ];

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 lg:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav aria-label="breadcrumb" className="text-sm text-zinc-500">
        <Link href="/cidades" className="hover:text-ecopet-green">
          <T k="local.breadcrumb.brasil" />
        </Link>{" "}
        /{" "}
        <Link href={statePath(state)} className="hover:text-ecopet-green">
          {state.name}
        </Link>{" "}
        / <span aria-current="page">{city}</span>
      </nav>

      <h1 className="mt-3 font-display text-3xl font-bold text-zinc-900 dark:text-white lg:text-4xl">
        <T k="local.city.title" vars={{ city, uf: state.uf }} />
      </h1>
      <p className="mt-3 max-w-3xl text-zinc-600 dark:text-zinc-300">
        <T k="local.city.subtitle" vars={{ city }} />
      </p>

      <dl className="mt-6 grid max-w-xl grid-cols-3 gap-3">
        {[
          { k: "local.city.statPartners" as const, v: dir.partnerCount },
          { k: "local.city.statServices" as const, v: dir.serviceCount },
          { k: "local.city.statOngs" as const, v: dir.ongCount },
        ].map((s) => (
          <div key={s.k} className="rounded-2xl bg-zinc-50 p-4 text-center dark:bg-white/5">
            <dt className="text-xs text-zinc-500">
              <T k={s.k} />
            </dt>
            <dd className="mt-1 text-2xl font-bold text-zinc-900 dark:text-white">{s.v}</dd>
          </div>
        ))}
      </dl>

      {dir.available ? (
        <>
          {dir.partners.length ? (
            <section className="mt-10" aria-labelledby="parceiros">
              <div className="flex items-center justify-between gap-4">
                <h2 id="parceiros" className="text-xl font-semibold text-zinc-900 dark:text-white">
                  <T k="local.city.partnersTitle" vars={{ city }} />
                </h2>
                <Link href={marketplaceHref} className="text-sm font-medium text-ecopet-green hover:underline">
                  <T k="local.city.seeAll" />
                </Link>
              </div>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {dir.partners.map((p) => (
                  <li key={p.userId} className="rounded-2xl border border-zinc-200 p-4 dark:border-white/10">
                    <p className="font-semibold text-zinc-900 dark:text-white">{p.businessName}</p>
                    <p className="text-xs uppercase tracking-wide text-zinc-500">{p.category}</p>
                    {p.description ? (
                      <p className="mt-2 line-clamp-2 text-sm text-zinc-600 dark:text-zinc-300">{p.description}</p>
                    ) : null}
                    <Link
                      href={`/marketplace/parceiro/${p.userId}`}
                      className="mt-3 inline-block text-sm font-medium text-ecopet-green hover:underline"
                    >
                      <T k="local.city.viewPartner" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {dir.ongs.length ? (
            <section className="mt-10" aria-labelledby="ongs">
              <h2 id="ongs" className="text-xl font-semibold text-zinc-900 dark:text-white">
                <T k="local.city.ongsTitle" vars={{ city }} />
              </h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {dir.ongs.map((o) => (
                  <li key={o.id} className="rounded-2xl border border-zinc-200 p-4 dark:border-white/10">
                    <p className="font-semibold text-zinc-900 dark:text-white">{o.name}</p>
                    {o.description ? (
                      <p className="mt-2 line-clamp-2 text-sm text-zinc-600 dark:text-zinc-300">{o.description}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      ) : (
        <section
          className="mt-10 grid gap-6 rounded-3xl border border-ecopet-green/30 bg-ecopet-green/5 p-6 lg:grid-cols-2"
          aria-labelledby="em-breve"
        >
          <div>
            <h2 id="em-breve" className="text-xl font-semibold text-zinc-900 dark:text-white">
              <T k="local.city.soonTitle" vars={{ city }} />
            </h2>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
              <T k="local.city.soonText" />
            </p>
          </div>
          <CityInterestForm uf={state.uf} city={city} />
        </section>
      )}

      <div className="mt-10 grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-zinc-200 p-5 dark:border-white/10">
          <h2 className="font-semibold text-zinc-900 dark:text-white">
            <T k="local.city.aiTitle" />
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
            <T k="local.city.aiText" />
          </p>
          <div className="mt-3 flex flex-wrap gap-3 text-sm font-medium">
            <Link href="/ia" className="text-ecopet-green hover:underline">
              <T k="local.city.aiCta" />
            </Link>
            <Link href="/marketplace/emergencia" className="text-red-600 hover:underline">
              <T k="local.city.emergency" />
            </Link>
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 p-5 dark:border-white/10">
          <h2 className="font-semibold text-zinc-900 dark:text-white">
            <T k="local.city.partnerCtaTitle" vars={{ city }} />
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
            <T k="local.city.partnerCtaText" />
          </p>
          <div className="mt-3 flex flex-wrap gap-3 text-sm font-medium">
            <Link href="/cadastro?tipo=parceiro" className="text-ecopet-green hover:underline">
              <T k="local.city.partnerCta" />
            </Link>
            <Link href="/cadastro?tipo=ong" className="text-ecopet-green hover:underline">
              <T k="local.city.ongCta" />
            </Link>
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 p-5 dark:border-white/10">
          <h2 className="font-semibold text-zinc-900 dark:text-white">
            <T k="local.city.statServices" />
          </h2>
          <div className="mt-3 flex flex-col gap-2 text-sm font-medium">
            <Link href={marketplaceHref} className="text-ecopet-green hover:underline">
              <T k="local.city.seeAll" />
            </Link>
            <Link href="/adocao" className="text-ecopet-green hover:underline">
              <T k="local.city.adoptionCta" />
            </Link>
          </div>
        </div>
      </div>

      {neighbors.length ? (
        <section className="mt-12" aria-labelledby="outras">
          <h2 id="outras" className="text-lg font-semibold text-zinc-900 dark:text-white">
            <T k="local.city.otherCities" vars={{ state: state.name }} />
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {neighbors.map((c) => (
              <li key={c}>
                <Link
                  href={cityPath(state, c)}
                  className="inline-block rounded-full border border-zinc-200 px-3 py-1 text-sm hover:border-ecopet-green dark:border-white/10"
                >
                  {c}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}

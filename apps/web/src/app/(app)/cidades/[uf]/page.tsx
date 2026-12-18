import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { T } from "@/components/shared/i18n/t";
import { BR_STATES, cityPath, findState, normalizeCityName, statePath } from "@/lib/geo/br-locations";
import { getStatePartnerCounts } from "@/lib/geo/local-directory";
import { SITE_URL } from "@/lib/seo/site-url";

export const revalidate = 3600;

export function generateStaticParams() {
  return BR_STATES.map((s) => ({ uf: s.uf.toLowerCase() }));
}

type Props = { params: Promise<{ uf: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const state = findState((await params).uf);
  if (!state) return {};
  return {
    title: `Pet shops, veterinários e adoção em ${state.name} (${state.uf})`,
    description: `Encontre pet shops, clínicas veterinárias, banho e tosa, ONGs e pets para adoção em ${state.cities.slice(0, 5).join(", ")} e outras cidades de ${state.name}.`,
    alternates: { canonical: `${SITE_URL}${statePath(state)}` },
  };
}

export default async function EstadoPage({ params }: Props) {
  const { uf } = await params;
  const state = findState(uf);
  if (!state || uf !== state.uf.toLowerCase()) notFound();
  const counts = await getStatePartnerCounts(state.uf);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Brasil", item: `${SITE_URL}/cidades` },
      { "@type": "ListItem", position: 2, name: state.name, item: `${SITE_URL}${statePath(state)}` },
    ],
  };

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 lg:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav aria-label="breadcrumb" className="text-sm text-zinc-500">
        <Link href="/cidades" className="hover:text-ecopet-green">
          <T k="local.breadcrumb.brasil" />
        </Link>{" "}
        / <span aria-current="page">{state.name}</span>
      </nav>
      <h1 className="mt-3 font-display text-3xl font-bold text-zinc-900 dark:text-white">
        <T k="local.state.title" vars={{ state: state.name }} />
      </h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-300">
        <T k="local.state.subtitle" />
      </p>
      <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {state.cities.map((city) => {
          const n = counts.get(normalizeCityName(city)) ?? 0;
          return (
            <li key={city}>
              <Link
                href={cityPath(state, city)}
                className="flex items-center justify-between rounded-2xl border border-zinc-200 p-4 transition hover:border-ecopet-green dark:border-white/10"
              >
                <span className="font-medium text-zinc-900 dark:text-white">{city}</span>
                <span className={`text-xs ${n ? "text-ecopet-green" : "text-zinc-400"}`}>
                  {n ? <T k="local.state.partners" vars={{ count: String(n) }} /> : <T k="local.state.soon" />}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="mt-8 text-sm text-zinc-500">
        <Link href="/marketplace" className="underline hover:text-ecopet-green">
          <T k="local.state.missingCity" />
        </Link>
      </p>
    </main>
  );
}

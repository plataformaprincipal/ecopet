import type { Metadata } from "next";
import Link from "next/link";
import { T } from "@/components/shared/i18n/t";
import { BR_REGION_LABEL, BR_STATES, type BrRegion, statePath } from "@/lib/geo/br-locations";
import { SITE_URL } from "@/lib/seo/site-url";
import type { TranslationKey } from "@/lib/i18n/types";

export const metadata: Metadata = {
  title: "EccoPet em todo o Brasil: pet shops, veterinários e adoção por cidade",
  description:
    "Encontre pet shops, veterinários, banho e tosa, ONGs e adoção de pets nos 26 estados e no Distrito Federal.",
  alternates: { canonical: `${SITE_URL}/cidades` },
};

const REGIONS: BrRegion[] = ["norte", "nordeste", "centro-oeste", "sudeste", "sul"];

export default function CidadesPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 lg:py-12">
      <h1 className="font-display text-3xl font-bold text-zinc-900 dark:text-white lg:text-4xl">
        <T k="local.index.title" />
      </h1>
      <p className="mt-3 max-w-2xl text-zinc-600 dark:text-zinc-300">
        <T k="local.index.subtitle" />
      </p>
      {REGIONS.map((region) => (
        <section key={region} className="mt-10" aria-labelledby={`r-${region}`}>
          <h2 id={`r-${region}`} className="text-xl font-semibold text-zinc-900 dark:text-white">
            <T k={`local.region.${region}` as TranslationKey} />
            <span className="sr-only"> ({BR_REGION_LABEL[region]})</span>
          </h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {BR_STATES.filter((s) => s.region === region).map((s) => (
              <li key={s.uf}>
                <Link
                  href={statePath(s)}
                  className="block rounded-2xl border border-zinc-200 p-4 transition hover:border-ecopet-green hover:shadow-sm dark:border-white/10"
                >
                  <span className="font-semibold text-zinc-900 dark:text-white">
                    {s.name} ({s.uf})
                  </span>
                  <span className="mt-1 block text-sm text-zinc-500">
                    <T k="local.index.capital" vars={{ city: s.capital }} /> ·{" "}
                    <T k="local.index.cities" vars={{ count: String(s.cities.length) }} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}

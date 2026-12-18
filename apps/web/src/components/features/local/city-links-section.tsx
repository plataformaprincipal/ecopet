import Link from "next/link";
import { T } from "@/components/shared/i18n/t";
import { BR_STATES, cityPath } from "@/lib/geo/br-locations";

/**
 * Links para as páginas locais de todas as capitais. Renderizado no servidor:
 * dá aos buscadores um caminho rastreável do catálogo até cada estado e cidade.
 */
export function CityLinksSection({ className }: { className?: string }) {
  return (
    <section
      aria-labelledby="encontre-por-cidade"
      className={className ?? "mx-auto mt-12 w-full max-w-6xl border-t border-zinc-200 px-4 py-8 dark:border-white/10"}
    >
      <h2 id="encontre-por-cidade" className="text-lg font-semibold text-zinc-900 dark:text-white">
        <T k="local.seo.findByCity" />
      </h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {BR_STATES.map((s) => (
          <li key={s.uf}>
            <Link
              href={cityPath(s, s.capital)}
              className="inline-block rounded-full border border-zinc-200 px-3 py-1 text-sm text-zinc-700 hover:border-ecopet-green hover:text-ecopet-green dark:border-white/10 dark:text-zinc-300"
            >
              {s.capital} - {s.uf}
            </Link>
          </li>
        ))}
        <li>
          <Link href="/cidades" className="inline-block px-3 py-1 text-sm font-medium text-ecopet-green hover:underline">
            <T k="local.seo.allCities" />
          </Link>
        </li>
      </ul>
    </section>
  );
}

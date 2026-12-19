"use client";

import { useEffect, useRef, useState } from "react";
import { getUserLocationMeta } from "@/lib/location/user-location";
import { api, useTk } from "./shared";

type Ad = { id: string; title: string; body: string | null; imageUrl: string | null; linkUrl: string; lostPet: boolean };

/** Espaço patrocinado, sempre identificado como tal. Sem anúncio, não ocupa a tela. */
export function SponsoredStrip({ slot, category, className = "" }: { slot: "FEED" | "MARKETPLACE" | "HOME" | "CAMPAIGNS"; category?: string; className?: string }) {
  const { tk } = useTk();
  const [ads, setAds] = useState<Ad[]>([]);
  useEffect(() => {
    const region = getUserLocationMeta().stateUf;
    const q = new URLSearchParams({ slot, ...(category ? { category } : {}), ...(region ? { region } : {}) });
    void api<{ placements: Ad[] }>(`/api/offers/placements?${q}`).then((r) => setAds(r.ok ? r.data.placements : []));
  }, [slot, category]);
  if (!ads.length) return null;
  return (
    <section aria-label={tk("offers.ads.sponsored")} className={`grid gap-3 sm:grid-cols-2 lg:grid-cols-3 ${className}`}>
      {ads.map((a) => <AdCard key={a.id} ad={a} />)}
    </section>
  );
}

function AdCard({ ad }: { ad: Ad }) {
  const { tk } = useTk();
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    // Conta exibição só quando metade do anúncio aparece na tela.
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      void api("/api/offers/placements", { body: { id: ad.id, event: "impression" } });
    }, { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, [ad.id]);
  const external = ad.linkUrl.startsWith("https://");
  return (
    <a ref={ref} href={ad.linkUrl} {...(external ? { target: "_blank", rel: "noopener sponsored nofollow" } : {})} onClick={() => navigator.sendBeacon?.("/api/offers/placements", new Blob([JSON.stringify({ id: ad.id, event: "click" })], { type: "application/json" }))} className="flex gap-3 rounded-[var(--radius-md)] border border-border bg-[var(--card)] p-3 hover:border-ecopet-green">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {ad.imageUrl && <img src={ad.imageUrl} alt="" className="h-20 w-20 shrink-0 rounded object-cover" />}
      <span className="min-w-0">
        <span className="block text-[11px] text-muted-foreground">{tk(ad.lostPet ? "offers.ads.lostPet" : "offers.ads.sponsored")}</span>
        <span className="block font-semibold">{ad.title}</span>
        {ad.body && <span className="line-clamp-3 block text-sm text-muted-foreground">{ad.body}</span>}
      </span>
    </a>
  );
}

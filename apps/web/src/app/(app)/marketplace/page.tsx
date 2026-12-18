import type { Metadata } from "next";
import { Suspense } from "react";
import { CityLinksSection } from "@/components/features/local/city-links-section";
import { SITE_URL } from "@/lib/seo/site-url";
import { MarketplacePageWrapper } from "@/components/features/marketplace/marketplace-page-wrapper";
import { MarketplaceCatalog } from "@/components/features/marketplace/marketplace-catalog";
import { MarketplaceGridSkeleton } from "@/components/features/marketplace/marketplace-skeleton";

export const metadata: Metadata = {
  title: "Marketplace pet: produtos, serviços e parceiros perto de você",
  description:
    "Ração, acessórios, banho e tosa, veterinários e serviços para pets de parceiros verificados em todo o Brasil. Busque pela sua cidade.",
  alternates: { canonical: `${SITE_URL}/marketplace` },
};

export default function MarketplacePage() {
  return (
    <MarketplacePageWrapper title="Marketplace">
      <Suspense fallback={<MarketplaceGridSkeleton />}>
        <MarketplaceCatalog />
      </Suspense>
      <CityLinksSection className="mt-12 border-t border-zinc-200 pt-8 dark:border-white/10" />
    </MarketplacePageWrapper>
  );
}

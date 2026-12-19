import { SponsoredStrip } from "@/components/features/offers/sponsored-strip";
import { PublicClientShell } from "@/components/features/public-client/public-client-shell";
import { PremiumPublicHome } from "@/components/features/public-premium/premium-public-home";

export default function HomePage() {
  return (
    <PublicClientShell>
      <PremiumPublicHome />
      <SponsoredStrip slot="HOME" className="mx-auto max-w-6xl px-4 pb-12" />
    </PublicClientShell>
  );
}

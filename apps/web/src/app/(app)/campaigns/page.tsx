import { SponsoredStrip } from "@/components/features/offers/sponsored-strip";
import { PublicCampaignsGallery } from "@/components/features/public/ngo/public-campaigns-gallery";

export default function CampaignsPublicRoute() {
  return (
    <>
      <SponsoredStrip slot="CAMPAIGNS" className="mx-auto w-full max-w-6xl px-4 pt-6" />
      <PublicCampaignsGallery />
    </>
  );
}

import { BubisChat } from "@/components/bubis/bubis-chat";
import { OfferStore } from "@/components/features/offers/offer-store";
import { EmergencyQuickHelp } from "@/components/emergency/emergency-quick-help";

export const metadata = {
  title: "Emergência veterinária — Bubis | EccoPet",
  description: "Triagem veterinária por inteligência artificial com a Bubis. Não substitui atendimento presencial.",
  robots: { index: false },
};

export default function EmergenciaPage() {
  return (
    <>
      <EmergencyQuickHelp />
      <div className="mx-auto w-full max-w-5xl px-4">
        <OfferStore families={["EMG"]} title="offers.family.EMG" hideWhenEmpty />
      </div>
      <BubisChat />
    </>
  );
}

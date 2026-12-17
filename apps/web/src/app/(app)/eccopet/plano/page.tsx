import type { Metadata } from "next";
import { AiPlanPage } from "@/components/features/ai-commerce/plan/ai-plan-page";
import { SITE_URL } from "@/lib/seo/site-url";

export const metadata: Metadata = {
  title: "Plano EccoPet AI: as 13 ferramentas por R$ 29,90",
  description:
    "Avaliação, triagem, exames, nutrição, peso, comportamento, vacinas e mais para todos os seus pets, com até 30 usos a cada 30 dias. Sem renovação automática.",
  alternates: { canonical: `${SITE_URL}/eccopet/plano` },
};

export default function Page() {
  return <AiPlanPage />;
}

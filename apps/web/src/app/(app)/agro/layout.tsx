import type { Metadata } from "next";
import { IntegrationLanding } from "@/components/features/integration-request/integration-landing";

export const metadata: Metadata = { title: "Agro Inteligente | EccoPet" };

/**
 * As telas do Agro mostram números de demonstração e não leem o banco. Até haver dados
 * reais, toda a área abre esta página; para voltar, renderize children dentro de AgroShell.
 */
export default function AgroLayout() {
  return <IntegrationLanding area="AGRO" />;
}

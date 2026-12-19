import type { Metadata } from "next";
import { IntegrationLanding } from "@/components/features/integration-request/integration-landing";

export const metadata: Metadata = { title: "Central de Robôs | EccoPet" };

export default function RobotsPage() {
  return <IntegrationLanding area="ROBOTS" />;
}

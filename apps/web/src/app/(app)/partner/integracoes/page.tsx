import { IntegrationRequest } from "@/components/features/integration-request/integration-request";
import { PartnerErpPage } from "@/components/features/partner/erp/partner-erp-page";

export default function PartnerIntegracoesPage() {
  return (
    <div className="space-y-6">
      <PartnerErpPage moduleId="integracoes" />
      <IntegrationRequest area="DEVICES" />
    </div>
  );
}

import { IntegrationRequest } from "@/components/features/integration-request/integration-request";
import { PartnerErpPage } from "@/components/features/partner/erp/partner-erp-page";

export default function PartnerIotPage() {
  return (
    <div className="space-y-6">
      <PartnerErpPage moduleId="iot" />
      <IntegrationRequest area="DEVICES" />
    </div>
  );
}

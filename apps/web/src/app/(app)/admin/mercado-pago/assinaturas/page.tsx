import { T } from "@/components/shared/i18n/t";
import { MercadoPagoHubPanel } from "@/components/features/admin/mercado-pago-hub-panel";

export default function AdminMpAssinaturasPage() {
  return (
    <div className="space-y-2">
      <MercadoPagoHubPanel />
      <p className="px-6 text-sm text-muted-foreground">
        Planos e assinaturas MP: <strong>NOT_APPLICABLE</strong> <T k="adm.page.recorrenciaNaoAtivadaEventosSao" />
      </p>
    </div>
  );
}

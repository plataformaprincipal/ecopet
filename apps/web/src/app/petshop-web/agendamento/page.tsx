import { T } from "@/components/shared/i18n/t";
import { PetshopHeader } from "@/components/features/petshop-web/petshop-header";
import { PetshopFooter } from "@/components/features/petshop-web/petshop-footer";
import { SchedulingForm } from "@/components/features/petshop-web/scheduling-form";

export default function AgendamentoPage() {
  return (
    <>
      <PetshopHeader />
      <main className="py-5">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-8">
              <h1 className="petshop-section-title mb-2">Agendamento</h1>
              <p className="text-muted mb-4">
                <T k="etc.page.agendeOsServicosDe" /> <strong>Banho</strong> <T k="etc.page.eOu" /> <strong>Tosa</strong> via{" "}
                <strong>tele-busca</strong> <T k="etc.page.buscaDoPetEmDomicilio" />{" "}
                <strong><T k="etc.page.entregaNoLocal" /></strong> <T k="etc.page.tutorLevaOPetAo" />
              </p>
              <SchedulingForm />
            </div>
          </div>
        </div>
      </main>
      <PetshopFooter />
    </>
  );
}

import { T } from "@/components/shared/i18n/t";
import { PetshopHeader } from "@/components/features/petshop-web/petshop-header";
import { PetshopFooter } from "@/components/features/petshop-web/petshop-footer";
import { PetRegistrationForm } from "@/components/features/petshop-web/pet-registration-form";

export default function CadastroPetPage() {
  return (
    <>
      <PetshopHeader />
      <main className="py-5">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-8">
              <h1 className="petshop-section-title mb-2"><T k="etc.page.cadastroDePet" /></h1>
              <p className="text-muted mb-4">
                <T k="etc.page.registreAsInformacoesDoSeu" />
              </p>
              <PetRegistrationForm />
            </div>
          </div>
        </div>
      </main>
      <PetshopFooter />
    </>
  );
}

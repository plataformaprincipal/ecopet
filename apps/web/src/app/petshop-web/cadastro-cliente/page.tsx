import { T } from "@/components/shared/i18n/t";
import { PetshopHeader } from "@/components/features/petshop-web/petshop-header";
import { PetshopFooter } from "@/components/features/petshop-web/petshop-footer";
import { ClientRegistrationForm } from "@/components/features/petshop-web/client-registration-form";

export default function CadastroClientePage() {
  return (
    <>
      <PetshopHeader />
      <main className="py-5">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-8">
              <h1 className="petshop-section-title mb-2"><T k="etc.page.cadastroDeCliente" /></h1>
              <p className="text-muted mb-4">
                <T k="etc.page.preenchaTodosOsCamposAbaixo" /> <span className="text-danger">*</span> <T k="etc.page.saoObrigatoriosNoEnderecoApenas" /> <strong>Complemento</strong> e <strong><T k="etc.page.referencia" /></strong> <T k="etc.page.saoOpcionais" />
              </p>
              <ClientRegistrationForm />
            </div>
          </div>
        </div>
      </main>
      <PetshopFooter />
    </>
  );
}

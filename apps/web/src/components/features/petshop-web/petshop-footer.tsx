import { T } from "@/components/shared/i18n/t";
import Link from "next/link";

const FOOTER_LINKS = {
  sistema: [
    { href: "/petshop-web", label: "Início" },
    { href: "/petshop-web/cadastro-cliente", label: "Cadastro Cliente" },
    { href: "/petshop-web/cadastro-pet", label: "Cadastro Pet" },
    { href: "/petshop-web/perfil", label: "Perfil Tutor & Pet" },
    { href: "/petshop-web/agendamento", label: "Agendamento" },
  ],
  ecopet: [
    { href: "/marketplace", label: "Marketplace" },
    { href: "/feed", label: "Rede Social" },
    { href: "/health", label: "EccoPet Health" },
    { href: "/ia", label: "Assistente IA" },
  ],
  legal: [
    { href: "#", label: "Política de Privacidade" },
    { href: "#", label: "Termos de Uso" },
    { href: "#", label: "LGPD" },
  ],
};

export function PetshopFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="petshop-footer pt-5 pb-4">
      <div className="container">
        <div className="row g-4">
          <div className="col-lg-4">
            <p className="footer-brand fs-5 mb-2">🐾 EMPRESA EccoPet</p>
            <p className="small mb-2"><T k="etc.petshopFooter.do" /> <strong><T k="etc.petshopFooter.grupoCafePlatine" /></strong></p>
            <p className="small opacity-75">
              <T k="etc.petshopFooter.sistemaWebIntegradoParaGestao" />
            </p>
            <p className="small mt-3">
              <strong>Contato:</strong><br />
              <a href="tel:+5583999015377">📞 (83) 99901-5377</a><br />
              <a href="mailto:contato@ecopet.com.br">✉️ contato@ecopet.com.br</a>
            </p>
          </div>

          <div className="col-6 col-lg-2">
            <h6 className="text-white fw-semibold mb-3">Sistema Web</h6>
            <ul className="list-unstyled small">
              {FOOTER_LINKS.sistema.map((l) => (
                <li key={l.href} className="mb-2">
                  <Link href={l.href}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="col-6 col-lg-2">
            <h6 className="text-white fw-semibold mb-3">Ecossistema EccoPet</h6>
            <ul className="list-unstyled small">
              {FOOTER_LINKS.ecopet.map((l) => (
                <li key={l.href} className="mb-2">
                  <Link href={l.href}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="col-lg-4">
            <h6 className="text-white fw-semibold mb-3"><T k="etc.petshopFooter.informacoesLegais" /></h6>
            <ul className="list-unstyled small">
              {FOOTER_LINKS.legal.map((l) => (
                <li key={l.label} className="mb-2">
                  <a href={l.href}>{l.label}</a>
                </li>
              ))}
            </ul>
            <p className="small opacity-75 mt-3">
              <T k="etc.petshopFooter.cnpj000000000001" /><br />
              <T k="etc.petshopFooter.joaoPessoaPbBrasil" />
            </p>
          </div>
        </div>

        <hr className="footer-divider my-4" />

        <div className="row align-items-center">
          <div className="col-md-6">
            <p className="small mb-0 opacity-75">
              © {year} <strong>EMPRESA EccoPet</strong> <T k="etc.petshopFooter.grupoCafePlatineTodosOs" />
            </p>
          </div>
          <div className="col-md-6 text-md-end mt-2 mt-md-0">
            <span className="petshop-integration-badge me-2">Marketplace</span>
            <span className="petshop-integration-badge me-2">Health</span>
            <span className="petshop-integration-badge">IA EccoPet</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

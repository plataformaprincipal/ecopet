import { T } from "@/components/shared/i18n/t";
import Link from "next/link";
import Image from "next/image";
import { AccessibleFormDemo } from "@/components/shared/accessibility/accessible-form-demo";

export const metadata = {
  title: "Formulário acessível — EccoPet",
  description: "Demonstração de formulário HTML acessível e uso do atributo alt em imagens.",
};

export default function FormularioAcessivelPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-8 p-6">
      <header>
        <h1 className="text-2xl font-semibold"><T k="etc.page.formularioAcessivelDemonstracaoAcademica" /></h1>
        <p className="mt-2 text-sm text-muted-foreground">
          <T k="etc.page.estaPaginaDemonstraElementosDe" /> <code>aria-describedby</code> <T k="etc.page.eImagemCom" />{" "}
          <code>alt</code> <T k="etc.page.descritivoNaoGravaDadosNo" />
        </p>
        <p className="mt-2 text-sm">
          <T k="etc.page.consulteADocumentacaoDeAjuda" />
        </p>
      </header>

      <section aria-labelledby="demo-image-heading">
        <h2 id="demo-image-heading" className="mb-3 text-lg font-medium">
          <T k="etc.page.imagemComAudiodescricaoAlt" />
        </h2>
        <div className="relative aspect-video max-w-md overflow-hidden rounded-lg border">
          <Image
            src="https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=800"
            alt="Cachorro e gato representando o ecossistema EccoPet"
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, 400px"
          />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Imagens informativas devem ter <code>alt</code> descritivo. Imagens puramente decorativas
          usam <code>alt=&quot;&quot;</code>.
        </p>
      </section>

      <AccessibleFormDemo />

      <nav className="text-sm">
        <Link href="/" className="underline">
          <T k="etc.page.voltarAoInicio3" />
        </Link>
      </nav>
    </main>
  );
}

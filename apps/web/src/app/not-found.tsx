import { T } from "@/components/shared/i18n/t";
import Link from "next/link";
import { EcoPetLogo } from "@/components/shared/brand/ecopet-logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-white px-6 text-center dark:bg-ecopet-dark-bg">
      <EcoPetLogo variant="light" size="lg" showText />
      <div>
        <h1 className="heading-2">
          <T k="etc.notFound.paginaNaoEncontrada" />
        </h1>
        <p className="body-text mt-2 max-w-md">
          <T k="etc.notFound.oEnderecoQueVoceAcessou" />
        </p>
      </div>
      <Link href="/">
        <Button><T k="etc.notFound.voltarAoInicio" /></Button>
      </Link>
    </div>
  );
}

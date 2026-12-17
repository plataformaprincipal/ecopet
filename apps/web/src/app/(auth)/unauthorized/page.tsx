import { T } from "@/components/shared/i18n/t";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function UnauthorizedPage() {
  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle><T k="etc.page.acessoNaoAutorizado" /></CardTitle>
        <CardDescription>
          <T k="etc.page.voceNaoTemPermissaoPara" />
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <Button asChild className="w-full rounded-2xl">
          <Link href="/login"><T k="etc.page.fazerLogin" /></Link>
        </Button>
        <Button asChild variant="outline" className="w-full rounded-2xl">
          <Link href="/"><T k="etc.page.voltarAoInicio" /></Link>
        </Button>
      </CardContent>
    </Card>
  );
}

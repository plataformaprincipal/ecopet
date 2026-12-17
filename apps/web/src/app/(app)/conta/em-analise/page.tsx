import { T } from "@/components/shared/i18n/t";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function PendingReviewPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 p-6">
      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle><T k="etc.page.contaEmAnalise" /></CardTitle>
          <CardDescription>
            <T k="etc.page.ola" /> {user.name}. Sua conta ({user.role}) está aguardando aprovação da equipe EccoPet.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <p>
            <T k="etc.page.enquantoIssoVocePodeCompletar" />
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href={
                user.role === "PARTNER"
                  ? "/dashboard/partner/profile"
                  : user.role === "ONG"
                    ? "/dashboard/ong/profile"
                    : "/perfil"
              }>
                <T k="etc.page.completarPerfil" />
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={
                user.role === "PARTNER"
                  ? "/dashboard/partner"
                  : user.role === "ONG"
                    ? "/dashboard/ong"
                    : "/dashboard"
              }>
                <T k="etc.page.voltarAoPainel" />
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}

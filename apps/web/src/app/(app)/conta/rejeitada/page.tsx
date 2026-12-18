import { T } from "@/components/shared/i18n/t";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function RejectedAccountPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.accountStatus !== "REJECTED") redirect("/dashboard");

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 p-6">
      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle><T k="etc.page.cadastroNaoAprovado" /></CardTitle>
          <CardDescription><T k="etc.page.suaSolicitacaoDeAcessoA" /></CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          {user.accountStatusReason ? (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-red-900">
              <strong>Motivo:</strong> {user.accountStatusReason}
            </p>
          ) : (
            <p><T k="etc.page.entreEmContatoComO" /></p>
          )}
          <Button asChild variant="outline">
            <Link href="/login"><T k="etc.page.voltarAoLogin2" /></Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}

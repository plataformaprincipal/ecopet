import { T } from "@/components/shared/i18n/t";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function SuspendedAccountPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.accountStatus !== "SUSPENDED") redirect("/dashboard");

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 p-6">
      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle><T k="etc.page.contaSuspensa" /></CardTitle>
          <CardDescription><T k="etc.page.oAcessoASuaConta" /></CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <p>
            <T k="etc.page.seVoceAcreditaQueIsso" />
          </p>
          <Button asChild variant="outline">
            <Link href="/login"><T k="etc.page.voltarAoLogin" /></Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}

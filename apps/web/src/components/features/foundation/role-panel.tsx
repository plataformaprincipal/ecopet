import type React from "react";
import { T } from "@/components/shared/i18n/t";
import type { SafeUser } from "@/lib/auth";
import { formatUserRole } from "@/lib/auth/format-user-role";
import { getClientDisplayUsername, getFirstName } from "@/lib/validation/full-name";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LogoutButton } from "@/components/shared/auth/logout-button";

interface FoundationRolePanelProps {
  user: SafeUser;
  title: string;
  description: React.ReactNode;
}

export function FoundationRolePanel({ user, title, description }: FoundationRolePanelProps) {
  const statusLabel =
    user.accountStatus === "PENDING"
      ? "Pendente de aprovação"
      : user.accountStatus === "SUSPENDED"
        ? "Suspensa"
        : user.accountStatus === "REJECTED"
          ? "Rejeitada"
          : "Ativa";

  const isClient = user.role === "CLIENT";
  const displayUsername = getClientDisplayUsername(user.username, user.name);

  return (
    <main className="min-h-screen bg-gray-50 py-8">
      <div className="mx-auto max-w-2xl space-y-4 p-6">
        {isClient && (
          <p className="text-xl font-semibold text-green-800" aria-label={`Saudação: Olá, ${getFirstName(user.name)}`}>
            <T k="fnd.rolePanel.ola" /> {getFirstName(user.name)}
          </p>
        )}
        <Card>
          <CardHeader>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p>
              <strong><T k="fnd.rolePanel.usuario" /></strong> {isClient ? displayUsername : user.name}
            </p>
            <p>
              <strong><T k="fnd.rolePanel.eMail" /></strong> {user.email}
            </p>
            <p>
              <strong><T k="fnd.rolePanel.perfil" /></strong> {formatUserRole(user.role)}
            </p>
            <p>
              <strong><T k="fnd.rolePanel.statusDaConta" /></strong> {statusLabel}
            </p>
            {user.partnerProfile && (
              <p>
                <strong><T k="fnd.rolePanel.parceiro" /></strong> {user.partnerProfile.businessName}
              </p>
            )}
            {user.ongProfile && (
              <p>
                <strong>ONG:</strong> {user.ongProfile.ongName}
              </p>
            )}
            <p className="text-muted-foreground pt-2">
              <T k="fnd.rolePanel.osModulosDestePainelSerao" />
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Button asChild variant="default">
                <Link href={
                  user.role === "CLIENT"
                    ? "/dashboard/client/profile"
                    : user.role === "PARTNER"
                      ? "/dashboard/partner/profile"
                      : user.role === "ONG"
                        ? "/dashboard/ong/profile"
                        : "/perfil"
                }><T k="fnd.rolePanel.meuPerfil" /></Link>
              </Button>
              {user.role === "CLIENT" && (
                <>
                  <Button asChild variant="outline"><Link href="/dashboard/client/pets">Meus pets</Link></Button>
                  <Button asChild variant="outline"><Link href="/servicos"><T k="fnd.rolePanel.servicos" /></Link></Button>
                  <Button asChild variant="outline"><Link href="/produtos"><T k="fnd.rolePanel.produtos" /></Link></Button>
                  <Button asChild variant="outline"><Link href="/dashboard/client/appointments">Agendamentos</Link></Button>
                  <Button asChild variant="outline"><Link href="/dashboard/client/orders"><T k="fnd.rolePanel.pedidos" /></Link></Button>
                  <Button asChild variant="outline"><Link href="/carrinho"><T k="fnd.rolePanel.carrinho" /></Link></Button>
                </>
              )}
              {user.role === "PARTNER" && user.accountStatus !== "SUSPENDED" && user.accountStatus !== "REJECTED" && (
                <>
                  <Button asChild variant="outline"><Link href="/dashboard/partner/services"><T k="fnd.rolePanel.servicos" /></Link></Button>
                  <Button asChild variant="outline"><Link href="/dashboard/partner/products"><T k="fnd.rolePanel.produtos" /></Link></Button>
                  <Button asChild variant="outline"><Link href="/dashboard/partner/inventory">Estoque</Link></Button>
                  <Button asChild variant="outline"><Link href="/dashboard/partner/orders"><T k="fnd.rolePanel.pedidos" /></Link></Button>
                  <Button asChild variant="outline"><Link href="/dashboard/partner/availability">Disponibilidade</Link></Button>
                  <Button asChild variant="outline"><Link href="/dashboard/partner/appointments">Agendamentos</Link></Button>
                </>
              )}
              {user.role === "ADMIN" && (
                <>
                  <Button asChild variant="outline"><Link href="/dashboard/admin/accounts">Contas</Link></Button>
                  <Button asChild variant="outline"><Link href="/dashboard/admin/products"><T k="fnd.rolePanel.produtos" /></Link></Button>
                  <Button asChild variant="outline"><Link href="/dashboard/admin/orders"><T k="fnd.rolePanel.pedidos" /></Link></Button>
                  <Button asChild variant="outline"><Link href="/dashboard/admin/reviews"><T k="fnd.rolePanel.avaliacoes" /></Link></Button>
                  <Button asChild variant="outline"><Link href="/dashboard/admin/audit-logs">Auditoria</Link></Button>
                </>
              )}
              <Button asChild variant="outline">
                <Link href="/configuracoes"><T k="fnd.rolePanel.configuracoes" /></Link>
              </Button>
              <LogoutButton />
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

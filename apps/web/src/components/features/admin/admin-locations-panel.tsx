"use client";

import { useTranslation } from "@/providers/i18n-provider";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminPageHeader } from "./ui/admin-page-header";

export function AdminLocationsPanel() {
  const { t } = useTranslation();
  return (
    <div className="space-y-6 p-4 md:p-6">
      <AdminPageHeader
        title={t("adm.adminLocationsPanel.localizacoes")}
        description={t("adm.adminLocationsPanel.mapasAdministrativosDeParceirosE")}
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Localizações" },
        ]}
      >
        <Button asChild variant="outline">
          <Link href="/admin/integracoes/google-maps">{t("adm.adminLocationsPanel.diagnosticoMaps")}</Link>
        </Button>
      </AdminPageHeader>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("adm.adminLocationsPanel.parceiros")}</CardTitle>
            <CardDescription>Estabelecimentos comerciais com coordenadas.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/admin/parceiros/mapa">{t("adm.adminLocationsPanel.abrirMapaDeParceiros")}</Link>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>ONGs</CardTitle>
            <CardDescription>{t("adm.adminLocationsPanel.somenteLocalizacaoPublicaAutorizada")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/admin/ongs/mapa">{t("adm.adminLocationsPanel.abrirMapaDeOngs")}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

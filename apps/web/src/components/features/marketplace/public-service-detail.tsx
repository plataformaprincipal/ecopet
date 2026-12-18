"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useFoundationSession } from "@/hooks/use-foundation-session";
import { resolveServiceAlt } from "@/lib/catalog/images";
import { fetchWithTimeout } from "@/lib/http/fetch-with-timeout";

type LoadState = "loading" | "success" | "empty" | "error";

export function PublicServiceDetail() {
  const { t } = useTranslation();
  const params = useParams();
  const id = String(params.serviceId);
  const { user } = useFoundationSession();
  const [service, setService] = useState<Record<string, unknown> | null>(null);
  const [state, setState] = useState<LoadState>("loading");
  const [error, setError] = useState("");

  function load() {
    setState("loading");
    setError("");
    fetchWithTimeout(`/api/public/services/${id}`, { timeoutMs: 12_000 })
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.data?.service) {
          setService(d.data.service);
          setState("success");
          return;
        }
        setService(null);
        setState("empty");
        setError(d.error?.message ?? t("mkt2.publicServiceDetail.servicoNaoEncontrado"));
      })
      .catch((e) => {
        setService(null);
        setState("error");
        setError(e instanceof Error ? e.message : t("mkt2.publicServiceDetail.naoFoiPossivelCarregarO"));
      });
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (state === "loading") return <p>{t("mkt.publicServiceDetail.carregando")}</p>;
  if (state === "error" || state === "empty" || !service) {
    return (
      <div className="space-y-3 p-6 text-sm">
        <p className="text-red-600">{error || t("mkt2.publicServiceDetail.servicoNaoEncontrado")}</p>
        <Button size="sm" variant="outline" onClick={load}>
          {t("mkt.publicServiceDetail.tentarNovamente")}
        </Button>
        <Button asChild variant="ghost" size="sm">
          <Link href="/servicos">{t("mkt.publicServiceDetail.voltar")}</Link>
        </Button>
      </div>
    );
  }

  const provider = service.provider as Record<string, unknown> | undefined;
  const profile = provider?.partnerProfile as Record<string, string> | undefined;
  const extra = service.extraDetails as { observations?: string; catalogKey?: string; imageAlt?: string } | null;
  const image = typeof service.image === "string" ? service.image : null;
  const alt = resolveServiceAlt(
    String(service.name),
    extra?.catalogKey,
    service.shortDescription ? String(service.shortDescription) : null,
    extra
  );
  const bookHref = user
    ? `/dashboard/client/appointments/new?serviceId=${id}`
    : `/login?callbackUrl=${encodeURIComponent(`/dashboard/client/appointments/new?serviceId=${id}`)}`;

  return (
    <Card>
      <CardContent className="space-y-4 p-6">
        {image && (
          <div className="relative mx-auto aspect-video max-w-md overflow-hidden rounded-xl border bg-muted/20">
            <Image src={image} alt={alt} fill className="object-contain p-4" priority unoptimized />
          </div>
        )}
        <h1 className="text-2xl font-semibold">{String(service.name)}</h1>
        {service.shortDescription ? (
          <p className="text-muted-foreground">{String(service.shortDescription)}</p>
        ) : null}
        <p>{String(service.description)}</p>
        <p className="font-medium">
          {Number(service.price) > 0 ? `R$ ${Number(service.price).toFixed(2)}` : "Sob consulta"}
        </p>
        {service.durationMin ? (
          <p className="text-sm">{t("mkt.publicServiceDetail.duracao")} {Number(service.durationMin)} minutos</p>
        ) : null}
        {profile && (
          <p className="text-sm text-muted-foreground">
            {profile.businessName} — {profile.city}/{profile.state}
          </p>
        )}
        {extra?.observations && <p className="text-sm">{extra.observations}</p>}
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href={bookHref}>Agendar</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/servicos">{t("mkt.publicServiceDetail.voltar")}</Link>
          </Button>
        </div>
        {!user && (
          <p className="text-xs text-muted-foreground">
            {t("mkt.publicServiceDetail.facaLoginParaAgendarVisitantes")}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

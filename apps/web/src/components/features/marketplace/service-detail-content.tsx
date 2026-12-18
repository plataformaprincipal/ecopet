"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Calendar, Heart, Home, ChevronLeft, Clock, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { RatingStars } from "./rating-stars";
import { ServiceCard } from "./service-card";
import { useMarketplaceStore } from "@/store/marketplace-store";
import { fetchService, fetchReviews, fetchRelatedServices } from "@/lib/marketplace/api";
import { formatMpPrice, AI_TAG_LABELS } from "@/lib/marketplace/config";
import type { MarketplaceService, MarketplaceReview } from "@/lib/marketplace/types";
import { cn } from "@/lib/utils";
import { serviceImageAlt, avatarAlt } from "@/lib/accessibility/image-alt";
import { StartConversationButton } from "@/components/messages/StartConversationButton";
import { useTranslation } from "@/providers/i18n-provider";
import { useMarketplaceAuthGate } from "@/hooks/use-marketplace-auth-gate";
import { formatBrlFromCents } from "@/lib/pricing/display";
import { OFFICIAL_RULES } from "@/lib/pricing/official-rules";

interface ServiceDetailContentProps {
  id: string;
}

export function ServiceDetailContent({ id }: ServiceDetailContentProps) {
  const { t } = useTranslation();
  const { requireAuth, AuthModal } = useMarketplaceAuthGate();
  const { toggleFavoriteService, isFavoriteService } = useMarketplaceStore();
  const [service, setService] = useState<MarketplaceService | undefined>();
  const [reviews, setReviews] = useState<MarketplaceReview[]>([]);
  const [related, setRelated] = useState<MarketplaceService[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState("");

  useEffect(() => {
    Promise.all([
      fetchService(id),
      fetchReviews(id),
      fetchRelatedServices(id),
    ]).then(([s, r, rel]) => {
      setService(s);
      setReviews(r);
      setRelated(rel);
      if (s?.availableDates?.[0]) setSelectedDate(s.availableDates[0]);
    }).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="animate-pulse h-96 rounded-2xl bg-ecopet-gray/10" />;
  if (!service) return <p className="text-ecopet-gray">{t("mkt.serviceDetailContent.servicoNaoEncontrado")}</p>;

  const fav = isFavoriteService(service.id);

  return (
    <>
    <div>
      <Link href="/marketplace/servicos" className="mb-4 inline-flex items-center gap-1 text-sm text-ecopet-green">
        <ChevronLeft className="h-4 w-4" /> {t("mkt.serviceDetailContent.voltarAosServicos")}
      </Link>

      <div className="grid gap-8 lg:grid-cols-2">
        <div className="relative aspect-video overflow-hidden rounded-2xl bg-gray-100">
          <Image src={service.image} alt={serviceImageAlt(service.name)} fill className="object-cover" priority />
          {service.emergency && <Badge className="absolute left-3 top-3 bg-red-500 text-white">{t("mkt.serviceDetailContent.emergencia")}</Badge>}
        </div>

        <div>
          {service.aiTag && <Badge variant="premium" className="mb-2">{AI_TAG_LABELS[service.aiTag]}</Badge>}
          <h1 className="font-display text-2xl font-bold lg:text-3xl">{service.name}</h1>
          <div className="mt-2 flex items-center gap-2">
            <RatingStars rating={service.rating} size="md" />
            <span className="text-sm text-ecopet-gray">({service.reviewCount})</span>
          </div>
          <p className="mt-4 text-3xl font-extrabold text-ecopet-green">{formatMpPrice(service.price)}</p>
          {["VET_CONSULTATION", "VETERINARY", "EXAMS", "SURGERY", "EMERGENCY_24H"].includes(service.category) ? (
            <p className="mt-1 text-sm text-ecopet-gray">
              {t("mkt.serviceDetailContent.referenciaComercialOEstabelecimentoE")}
            </p>
          ) : (
            <p className="mt-1 text-sm text-ecopet-gray">{t("mkt.serviceDetailContent.aPartirDoPrecoInformado")}</p>
          )}
          <p className="mt-1 text-xs text-ecopet-gray" data-testid="service-booking-fee">
            Taxa de agendamento EccoPet: {formatBrlFromCents(OFFICIAL_RULES.serviceBookingFeeCents)} — exibida no resumo antes do pagamento.
          </p>
          {service.emergency ? (
            <p className="mt-1 text-xs text-ecopet-gray" data-testid="service-urgent-fee">
              {t("mkt3.urgentFee", { fee: formatBrlFromCents(OFFICIAL_RULES.serviceUrgentFeeCents) })}
            </p>
          ) : null}
          <p className="mt-4 text-ecopet-gray">{service.description}</p>

          <div className="mt-4 flex flex-wrap gap-3 text-sm">
            <span className="flex items-center gap-1"><Clock className="h-4 w-4" /> ~{service.durationMin} min</span>
            <span className="flex items-center gap-1"><MapPin className="h-4 w-4" /> {service.partner.location}</span>
            {service.homeService && <span className="flex items-center gap-1"><Home className="h-4 w-4" /> {t("mkt.serviceDetailContent.domicilio")}</span>}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {service.inPerson && <Badge>Presencial</Badge>}
            {service.telehealth && <Badge>Teleatendimento</Badge>}
          </div>

          <Link href={`/marketplace/parceiro/${service.partnerId}`} className="mt-4 inline-flex items-center gap-2 rounded-xl border p-3 hover:border-ecopet-green">
            <div className="relative h-10 w-10 overflow-hidden rounded-full">
              <Image src={service.partner.avatar} alt={avatarAlt(service.partner.name)} fill className="object-cover" />
            </div>
            <div>
              <p className="text-sm font-semibold">{service.partner.name}</p>
              <p className="text-xs text-ecopet-gray">{service.partner.distanceKm} km</p>
            </div>
          </Link>

          {service.availableDates && service.availableDates.length > 0 && (
            <div className="mt-6">
              <h3 className="text-sm font-semibold">{t("mkt.serviceDetailContent.datasDisponiveis")}</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {service.availableDates.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSelectedDate(d)}
                    className={cn(
                      "rounded-xl border px-4 py-2 text-sm",
                      selectedDate === d ? "border-ecopet-green bg-ecopet-green/10" : "hover:border-ecopet-green/50"
                    )}
                  >
                    {new Date(d + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" })}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 flex gap-2">
            <Button
              className="flex-1"
              size="lg"
              data-testid="marketplace-service-book"
              onClick={() => {
                const intent = `/agenda?servico=${service.id}`;
                requireAuth(() => {
                  window.location.href = intent;
                }, intent);
              }}
            >
              <Calendar className="h-5 w-5" /> {t("marketplace.schedule")}
            </Button>
            <StartConversationButton
              variant="outline"
              size="lg"
              className="shrink-0"
              participantUserId={service.partnerId}
              contextType="SERVICE"
              contextId={service.id}
              serviceId={service.id}
              title={service.name}
              label={t("messagesModule.askAboutService")}
              ariaLabel={t("messagesModule.askAboutService")}
            />
            <StartConversationButton
              variant="secondary"
              size="lg"
              className="shrink-0"
              participantUserId={service.partnerId}
              contextType="SERVICE"
              contextId={service.id}
              serviceId={service.id}
              description={t("mkt3.quoteFor", { name: service.name })}
              title={service.name}
              label={t("mkt.serviceDetailContent.solicitarOrcamento")}
              ariaLabel={t("mkt.serviceDetailContent.solicitarOrcamento")}
            />
            <Button size="lg" variant="outline" className={cn(fav && "text-red-500")} onClick={() => toggleFavoriteService(service.id)}>
              <Heart className={cn("h-5 w-5", fav && "fill-red-500")} />
            </Button>
          </div>

          <Link href="/marketplace/personalizados" className="mt-3 block">
            <Button variant="ghost" className="w-full">{t("mkt.serviceDetailContent.solicitarOrcamentoPersonalizado")}</Button>
          </Link>
        </div>
      </div>

      <Card className="mt-8">
        <CardContent className="p-6">
          <h3 className="font-bold">{t("marketplace.servicesPage.bookingTitle")}</h3>
          <p className="mt-2 text-sm text-ecopet-gray">{t("marketplace.servicesPage.bookingHint")}</p>
        </CardContent>
      </Card>

      <section className="mt-8">
        <h3 className="mb-4 font-bold">{t("mkt.serviceDetailContent.avaliacoes")}</h3>
        {reviews.length === 0 ? (
          <p className="text-sm text-ecopet-gray">{t("mkt.serviceDetailContent.semAvaliacoesAinda")}</p>
        ) : (
          reviews.map((r) => (
            <div key={r.id} className="mb-3 rounded-xl border p-4">
              <div className="flex items-center gap-2">
                <RatingStars rating={r.rating} />
                {r.verifiedPurchase ? (
                  <span className="rounded-full bg-ecopet-green/10 px-2 py-0.5 text-[10px] font-medium text-ecopet-green">
                    Compra verificada
                  </span>
                ) : null}
              </div>
              <p className="mt-2 text-sm">{r.comment}</p>
            </div>
          ))
        )}
      </section>

      {related.length > 0 && (
        <section className="mt-8">
          <h3 className="mb-4 font-bold">{t("mkt.serviceDetailContent.servicosRelacionados")}</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {related.map((s) => <ServiceCard key={s.id} service={s} compact />)}
          </div>
        </section>
      )}
    </div>
    {AuthModal}
    </>
  );
}

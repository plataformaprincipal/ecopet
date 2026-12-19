"use client";

import { useState } from "react";
import Link from "next/link";
import { MapPin, PhoneCall } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/providers/i18n-provider";
import { emergencyMapsUrl } from "@/lib/bubis/emergency-maps";

const SIGN_KEYS = [
  "signBreathing",
  "signBleeding",
  "signSeizure",
  "signPoison",
  "signTrauma",
  "signCollapse",
  "signBloat",
  "signUrine",
] as const;

/**
 * Ajuda imediata de emergência, gratuita e sem login: sinais de alerta e
 * busca do plantão veterinário mais próximo (localização do aparelho, com
 * alternativa sem localização). A IA nunca é o único caminho.
 */
export function EmergencyQuickHelp() {
  const { t } = useTranslation();
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState("");

  function openMaps(coords?: { lat: number; lng: number }) {
    window.open(emergencyMapsUrl(coords), "_blank", "noopener,noreferrer");
  }

  function findNearest() {
    setNote("");
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setNote(t("emergencyHelp.noGeolocation"));
      openMaps();
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        openMaps({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        setLocating(false);
        setNote(t("emergencyHelp.noGeolocation"));
        openMaps();
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300_000 }
    );
  }

  return (
    <section
      className="mx-auto mt-4 max-w-3xl rounded-[20px] border border-red-300 bg-red-50 p-4 text-sm dark:border-red-900 dark:bg-red-950/40"
      role="region"
      aria-label={t("emergencyHelp.title")}
      data-testid="emergency-quick-help"
    >
      <p className="text-base font-semibold">{t("emergencyHelp.title")}</p>
      <p className="mt-1">{t("emergencyHelp.intro")}</p>
      <ul className="mt-3 list-disc space-y-1 pl-5">
        {SIGN_KEYS.map((k) => (
          <li key={k}>{t(`emergencyHelp.${k}`)}</li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={findNearest} disabled={locating} data-testid="emergency-find-nearest">
          <MapPin className="mr-2 h-4 w-4" aria-hidden />
          {locating ? t("emergencyHelp.locating") : t("emergencyHelp.findNearest")}
        </Button>
        <Button variant="outline" asChild>
          <Link href="/marketplace/servicos?emergency24h=true">
            <PhoneCall className="mr-2 h-4 w-4" aria-hidden />
            {t("emergencyHelp.partners")}
          </Link>
        </Button>
      </div>
      {note ? <p className="mt-2 text-xs">{note}</p> : null}
      <p className="mt-3 text-xs text-[var(--ep-fg-muted)]">{t("emergencyHelp.disclaimer")}</p>
    </section>
  );
}

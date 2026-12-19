"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { localApi } from "@/lib/local-api.client";
import { useTranslation } from "@/providers/i18n-provider";

type Props = { pet: { id: string; name: string; isLost?: boolean; lostCity?: string | null; qrCodeSlug?: string | null }; onChange: () => Promise<void> | void };

/** Marca o pet como perdido ou encontrado e mostra o link público para compartilhar. */
export function LostPetControl({ pet, onChange }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [city, setCity] = useState("");
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(init: RequestInit) {
    setBusy(true);
    setError("");
    try {
      await localApi(`/api/client/pets/${pet.id}/lost`, init);
      setOpen(false);
      await onChange();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("pets.lostError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 space-y-2">
      {pet.isLost ? (
        <div className="space-y-2 rounded-[var(--radius-md)] border border-ep-danger/40 p-3 text-sm">
          <p className="flex items-center gap-2 font-semibold text-ep-danger">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden /> {t("pets.lostActive")}
            {pet.lostCity ? ` · ${pet.lostCity}` : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            {pet.qrCodeSlug ? (
              <Button asChild size="sm" variant="outline">
                <Link href={`/pet/${pet.qrCodeSlug}`} target="_blank">{t("pets.lostPublicPage")}</Link>
              </Button>
            ) : null}
            <Button size="sm" disabled={busy} onClick={() => void send({ method: "DELETE" })}>
              <CheckCircle2 className="mr-1 h-4 w-4" aria-hidden /> {t("pets.lostFound")}
            </Button>
          </div>
        </div>
      ) : open ? (
        <form
          className="space-y-2 rounded-[var(--radius-md)] border border-[var(--ep-border)] p-3"
          onSubmit={(e) => {
            e.preventDefault();
            void send({ method: "POST", body: JSON.stringify({ city, contact }) });
          }}
        >
          <p className="text-xs text-[var(--ep-fg-muted)]">{t("pets.lostNotice")}</p>
          <Input required minLength={2} value={city} onChange={(e) => setCity(e.target.value)} placeholder={t("pets.lostCity")} aria-label={t("pets.lostCity")} />
          <Input required minLength={8} value={contact} onChange={(e) => setContact(e.target.value)} placeholder={t("pets.lostContact")} aria-label={t("pets.lostContact")} />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={busy}>{t("pets.lostConfirm")}</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
          </div>
        </form>
      ) : (
        <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
          <AlertTriangle className="mr-1 h-4 w-4" aria-hidden /> {t("pets.lostMark")}
        </Button>
      )}
      {error ? <p role="alert" className="text-sm text-ep-danger">{error}</p> : null}
    </div>
  );
}

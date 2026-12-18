"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TurnstileField } from "@/components/security/turnstile-field";
import { useTurnstile } from "@/hooks/use-turnstile";
import { TURNSTILE_ACTIONS } from "@/lib/turnstile/actions";
import { getTurnstilePublicConfig } from "@/lib/turnstile/config";
import { useTranslation } from "@/providers/i18n-provider";

type Profile = "tutor" | "parceiro" | "ong";

/** "Avise-me quando a EccoPet chegar na minha cidade" (tutor, parceiro ou ONG). */
export function CityInterestForm({ uf, city }: { uf: string; city: string }) {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [profile, setProfile] = useState<Profile>("tutor");
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const turnstileEnabled = useMemo(() => getTurnstilePublicConfig().enabled, []);
  const turnstile = useTurnstile({ action: TURNSTILE_ACTIONS.CITY_INTEREST, required: turnstileEnabled });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!consent) {
      setError(t("local.interest.consentRequired"));
      return;
    }
    if (turnstileEnabled && !turnstile.isVerified) {
      setError(t("turnstile.required"));
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/public/city-interest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uf, city, email, profile, consent, turnstileToken: turnstile.consumeToken() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        setError(res.status === 429 ? t("local.interest.tooMany") : t("local.interest.error"));
        turnstile.reset();
        return;
      }
      setDone(true);
    } catch {
      setError(t("local.interest.error"));
      turnstile.reset();
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <p role="status" className="rounded-xl bg-ecopet-green/10 p-4 text-sm font-medium text-ecopet-green">
        {t("local.interest.done", { city })}
      </p>
    );
  }

  const profiles: Profile[] = ["tutor", "parceiro", "ong"];
  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-2 text-sm font-medium">{t("local.interest.iAm")}</legend>
        {profiles.map((p) => (
          <label
            key={p}
            className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm ${profile === p ? "border-ecopet-green bg-ecopet-green/10 text-ecopet-green" : "border-zinc-300 dark:border-white/20"}`}
          >
            <input
              type="radio"
              name="profile"
              value={p}
              checked={profile === p}
              onChange={() => setProfile(p)}
              className="sr-only"
            />
            {t(`local.interest.profile.${p}`)}
          </label>
        ))}
      </fieldset>
      <div>
        <label htmlFor="city-interest-email" className="mb-1 block text-sm font-medium">
          {t("local.interest.emailLabel")}
        </label>
        <Input
          id="city-interest-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t("local.interest.emailPlaceholder")}
        />
      </div>
      <label className="flex items-start gap-2 text-xs text-zinc-600 dark:text-zinc-300">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
        <span>{t("local.interest.consent", { city })}</span>
      </label>
      {turnstileEnabled ? (
        <TurnstileField
          action={TURNSTILE_ACTIONS.CITY_INTEREST}
          state={turnstile.state}
          resetKey={turnstile.resetKey}
          onVerify={turnstile.onVerify}
          onExpire={turnstile.onExpire}
          onError={turnstile.onError}
          onLoad={turnstile.onLoad}
        />
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={loading || !email}>
        {loading ? t("local.interest.sending") : t("local.interest.submit")}
      </Button>
    </form>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "@/providers/i18n-provider";
import type { TranslationKey } from "@/lib/i18n/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { safeNextPath } from "@/lib/admin/security/policy";

const KNOWN = ["INVALID", "EXPIRED", "RATE_LIMIT", "ADMIN_NOT_AUTHORIZED", "MAIL_FAILED", "UNAUTHORIZED"];

/** Verificação em duas etapas do Admin: o código é enviado automaticamente ao abrir a tela. */
export function AdminMfaForm() {
  const { t } = useTranslation();
  const search = useSearchParams();
  const next = safeNextPath(search.get("next"));
  const [email, setEmail] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [needLogin, setNeedLogin] = useState(false);
  const sentOnce = useRef(false);

  const errText = (c?: string) => t(`adminSec.mfa.err.${KNOWN.includes(c ?? "") ? c : "GENERIC"}` as TranslationKey);

  const send = useCallback(
    async (resend: boolean) => {
      setError(null);
      const res = await fetch("/api/auth/admin-mfa/send", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resend }),
      });
      const json = await res.json().catch(() => null);
      if (res.status === 401) setNeedLogin(true);
      if (!res.ok || !json?.success) return setError(errText(json?.error?.code ?? (res.status === 401 ? "UNAUTHORIZED" : undefined)));
      setEmail(json.data.email);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    if (sentOnce.current) return;
    sentOnce.current = true;
    void send(false);
  }, [send]);

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/admin-mfa/verify", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim() }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) return setError(errText(json?.error?.code));
      window.location.assign(next);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardContent className="space-y-4 p-6">
        <h1 className="text-xl font-semibold">{t("adminSec.mfa.title")}</h1>
        <p className="text-sm text-muted-foreground">{email ? t("adminSec.mfa.sent", { email }) : t("adminSec.mfa.sending")}</p>
        {error ? <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p> : null}
        {needLogin ? (
          <Button asChild>
            <Link href={`/login?callbackUrl=${encodeURIComponent(`/seguranca-admin/verificar?next=${next}`)}`}>{t("adminSec.login")}</Link>
          </Button>
        ) : (
          <form onSubmit={verify} className="space-y-3">
            <label className="block text-sm">
              {t("adminSec.mfa.code")}
              <Input
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                autoFocus
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={busy || code.length !== 6}>{t("adminSec.mfa.confirm")}</Button>
              <Button type="button" variant="outline" onClick={() => void send(true)}>{t("adminSec.mfa.resend")}</Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

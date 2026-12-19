"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "@/providers/i18n-provider";
import type { TranslationKey } from "@/lib/i18n/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type Info = { status: string; profile: string; email: string; loggedIn: boolean; emailMatches: boolean };

export function AdminInviteAccept() {
  const { t } = useTranslation();
  const token = useSearchParams().get("token") ?? "";
  const [info, setInfo] = useState<Info | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "NOT_FOUND" | "done">("loading");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const back = `/seguranca-admin/convite?token=${encodeURIComponent(token)}`;

  useEffect(() => {
    void (async () => {
      const res = await fetch(`/api/auth/admin-invite?token=${encodeURIComponent(token)}`, { credentials: "include" });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) return setState("NOT_FOUND");
      setInfo(json.data);
      setState("ready");
    })();
  }, [token]);

  async function accept() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/admin-invite", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        const code = String(json?.error?.code ?? "");
        const key = code.startsWith("INVITE_") ? `adminSec.inv.s.${code.replace("INVITE_", "")}` : "adminSec.mfa.err.GENERIC";
        return setError(code === "INVITE_EMAIL_MISMATCH" ? t("adminSec.inv.mismatch") : t(key as TranslationKey));
      }
      setState("done");
      setTimeout(() => window.location.assign("/admin"), 1200);
    } finally {
      setBusy(false);
    }
  }

  const profileLabel = info ? t(`erp.rh.p.${info.profile}` as TranslationKey) : "";

  return (
    <Card className="w-full max-w-md">
      <CardContent className="space-y-4 p-6">
        <h1 className="text-xl font-semibold">{t("adminSec.inv.title")}</h1>
        {state === "loading" ? <p className="text-sm text-muted-foreground">{t("adminSec.inv.loading")}</p> : null}
        {state === "NOT_FOUND" ? <p className="text-sm">{t("adminSec.inv.s.NOT_FOUND")}</p> : null}
        {state === "done" ? <p className="text-sm">{t("adminSec.inv.done")}</p> : null}
        {state === "ready" && info ? (
          <>
            <p className="text-sm">{t("adminSec.inv.info", { email: info.email, profile: profileLabel })}</p>
            {info.status !== "PENDING" ? (
              <p className="text-sm">{t(`adminSec.inv.s.${info.status}` as TranslationKey)}</p>
            ) : !info.loggedIn ? (
              <>
                <p className="text-sm text-muted-foreground">{t("adminSec.inv.needLogin")}</p>
                <div className="flex flex-wrap gap-2">
                  <Button asChild><Link href={`/login?callbackUrl=${encodeURIComponent(back)}`}>{t("adminSec.login")}</Link></Button>
                  <Button asChild variant="outline"><Link href={`/cadastro?callbackUrl=${encodeURIComponent(back)}`}>{t("adminSec.register")}</Link></Button>
                </div>
              </>
            ) : !info.emailMatches ? (
              <p className="text-sm">{t("adminSec.inv.mismatch")}</p>
            ) : (
              <Button onClick={() => void accept()} disabled={busy}>{t("adminSec.inv.accept")}</Button>
            )}
            {error ? <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p> : null}
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}

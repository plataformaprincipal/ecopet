"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "@/providers/i18n-provider";
import type { TranslationKey } from "@/lib/i18n/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type Info = { status: string; profile: string; email: string; loggedIn: boolean; emailMatches: boolean };

export function AdminInviteAccept() {
  const { t } = useTranslation();
  const token = useSearchParams().get("token") ?? "";
  const [info, setInfo] = useState<Info | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "NOT_FOUND" | "done">("loading");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  useEffect(() => {
    void (async () => {
      const res = await fetch(`/api/auth/admin-invite?token=${encodeURIComponent(token)}`, { credentials: "include" });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) return setState("NOT_FOUND");
      setInfo(json.data);
      setState("ready");
    })();
  }, [token]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) return setError(t("adminSec.inv.pw.mismatch"));
    setBusy(true);
    try {
      const res = await fetch("/api/auth/admin-invite", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password, confirmPassword: confirm }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        const code = String(json?.error?.code ?? "");
        if (code === "WEAK_PASSWORD" || code === "INVALID") return setError(t("adminSec.inv.pw.weak"));
        if (code === "PASSWORD_MISMATCH") return setError(t("adminSec.inv.pw.mismatch"));
        const key = code.startsWith("INVITE_") ? `adminSec.inv.s.${code.replace("INVITE_", "")}` : "adminSec.mfa.err.GENERIC";
        return setError(t(key as TranslationKey));
      }
      setState("done");
      window.location.assign("/admin");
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
            ) : (
              <form onSubmit={(e) => void submit(e)} className="space-y-3">
                <p className="text-sm text-muted-foreground">{t("adminSec.inv.pw.hint")}</p>
                <label className="block space-y-1 text-sm">
                  <span>{t("adminSec.inv.pw.password")}</span>
                  <Input type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
                </label>
                <label className="block space-y-1 text-sm">
                  <span>{t("adminSec.inv.pw.confirm")}</span>
                  <Input type="password" autoComplete="new-password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
                </label>
                <Button type="submit" disabled={busy} className="w-full">{t("adminSec.inv.pw.submit")}</Button>
              </form>
            )}
            {error ? <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p> : null}
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}

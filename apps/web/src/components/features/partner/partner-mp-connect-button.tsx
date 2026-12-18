"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function PartnerMpConnectButton({
  oauthConfigured,
  endpoint = "/api/partner/financeiro/mp-connection",
}: {
  oauthConfigured: boolean;
  endpoint?: string;
}) {
  const { t } = useTranslation();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!oauthConfigured) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("pnl.partnerMpConnectButton.integracaoDeVendedorMercadoPago")}
      </p>
    );
  }

  async function connect() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        credentials: "include",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message ?? "Não foi possível iniciar a autorização.");
      }
      window.location.href = json.data.authorizationUrl;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro");
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button type="button" onClick={() => void connect()} disabled={busy}>
        {busy ? "Conectando…" : "CONECTAR MERCADO PAGO"}
      </Button>
      {error ? (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

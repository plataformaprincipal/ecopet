"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { useEffect } from "react";

/**
 * Handler de erro de nível raiz (captura falhas no próprio root layout).
 * Precisa renderizar <html> e <body> porque substitui o layout inteiro.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useTranslation();
  useEffect(() => {
    void fetch("/api/telemetry/client-error", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: error.name || "GlobalError",
        message: (error.message || "Unknown").slice(0, 500),
        stack: error.stack?.slice(0, 2000),
        digest: error.digest,
        route: typeof window !== "undefined" ? window.location.pathname : undefined,
      }),
    }).catch(() => undefined);

    if (process.env.NODE_ENV !== "production") {
      console.error("[global-error]", error);
    }
  }, [error]);

  return (
    <html lang="pt-BR">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, sans-serif",
          background: "#003B16",
          color: "#fff",
          padding: "1.5rem",
        }}
      >
        <div style={{ maxWidth: 440, textAlign: "center" }}>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 800, marginBottom: "0.5rem" }}>
            Algo deu errado
          </h1>
          <p style={{ opacity: 0.85, marginBottom: "1.5rem", lineHeight: 1.6 }}>
            {t("etc.globalError.ocorreuUmErroInesperadoVoce")}
          </p>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              background: "#f5c800",
              color: "#003B16",
              border: "none",
              borderRadius: 12,
              padding: "0.75rem 1.5rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {t("etc.globalError.tentarNovamente")}
          </button>
        </div>
      </body>
    </html>
  );
}

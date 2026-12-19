"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/providers/i18n-provider";

type Charge = {
  paymentId: string;
  orderNumber: number;
  amount: number;
  txid: string;
  key: string;
  keyType: string;
  holder: string;
  bank: string;
  brCode: string;
  qrDataUrl: string;
};

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/**
 * Pix direto na conta da EccoPet: mostra chave, QR Code e copia e cola.
 * O pedido só é liberado quando o Admin confirma o recebimento.
 */
export function ManualPixCheckout(props: {
  ensureOrder: () => Promise<{ id: string; total: number }>;
  onSubmitted: (orderId: string) => void;
}) {
  const { t } = useTranslation();
  const [charge, setCharge] = useState<Charge | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<"" | "code" | "key">("");
  const [done, setDone] = useState(false);

  async function generate() {
    setBusy(true);
    setError("");
    try {
      const order = await props.ensureOrder();
      const res = await fetch("/api/checkout/pix-direto", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.id }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) throw new Error(data?.error?.message ?? t("pixDirect.error"));
      setCharge(data.data.charge as Charge);
      setOrderId(order.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("pixDirect.error"));
    } finally {
      setBusy(false);
    }
  }

  async function copy(text: string, what: "code" | "key") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      window.setTimeout(() => setCopied(""), 2500);
    } catch {
      setCopied("");
    }
  }

  if (done && charge) {
    return (
      <div className="rounded-2xl border border-[var(--ep-border)] p-4 text-sm" role="status" data-testid="pix-direct-submitted">
        <p className="font-semibold">{t("pixDirect.submittedTitle")}</p>
        <p className="mt-1">{t("pixDirect.submittedBody")}</p>
        <Button asChild variant="outline" className="mt-3">
          <Link href="/pedidos">{t("pixDirect.myOrders")}</Link>
        </Button>
      </div>
    );
  }

  if (!charge) {
    return (
      <div className="space-y-2" data-testid="pix-direct">
        <p className="text-sm text-muted-foreground">{t("pixDirect.intro")}</p>
        <Button type="button" onClick={() => void generate()} disabled={busy}>
          {busy ? t("pixDirect.generating") : t("pixDirect.generate")}
        </Button>
        {error ? (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--ep-border)] p-4 text-sm" data-testid="pix-direct-charge">
      <p className="text-base font-semibold">
        {t("pixDirect.amount")}: {brl(charge.amount)}
      </p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={charge.qrDataUrl} alt={t("pixDirect.qrAlt")} width={220} height={220} className="mx-auto rounded-xl bg-white p-2" />
      <div>
        <p className="font-medium">{t("pixDirect.copyPaste")}</p>
        <p className="mt-1 break-all rounded-xl bg-[var(--ep-bg-elevated)] p-2 font-mono text-xs">{charge.brCode}</p>
        <Button type="button" variant="outline" className="mt-2" onClick={() => void copy(charge.brCode, "code")}>
          {copied === "code" ? t("pixDirect.copied") : t("pixDirect.copyCode")}
        </Button>
      </div>
      <div className="grid gap-1">
        <p>
          <span className="font-medium">{t("pixDirect.key")} ({charge.keyType}):</span> {charge.key}{" "}
          <button type="button" className="underline" onClick={() => void copy(charge.key, "key")}>
            {copied === "key" ? t("pixDirect.copied") : t("pixDirect.copyKey")}
          </button>
        </p>
        <p>
          <span className="font-medium">{t("pixDirect.holder")}:</span> {charge.holder}
        </p>
        {charge.bank ? (
          <p>
            <span className="font-medium">{t("pixDirect.bank")}:</span> {charge.bank}
          </p>
        ) : null}
        <p>
          <span className="font-medium">{t("pixDirect.reference")}:</span> {charge.txid}
        </p>
      </div>
      <p className="text-xs text-muted-foreground">{t("pixDirect.notice")}</p>
      <Button
        type="button"
        onClick={() => {
          setDone(true);
          if (orderId) props.onSubmitted(orderId);
        }}
      >
        {t("pixDirect.iPaid")}
      </Button>
    </div>
  );
}

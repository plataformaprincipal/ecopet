"use client";

import { useTranslation } from "@/providers/i18n-provider";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminPageHeader } from "./ui/admin-page-header";

type PaymentRow = {
  id: string;
  orderId: string;
  orderNumber: number;
  clientName: string;
  partnerName: string | null;
  pricingVersion: string | null;
  eccopetRevenue: number | null;
  partnerAmount: number | null;
  paymentMethod: string | null;
  amount: number;
  refundedAmount: number;
  refundableBalance: number;
  status: string;
  environment: string;
  providerPaymentIdMasked: string | null;
  createdAt: string;
};

export function AdminFinanceiroPagamentosPanel() {
  const { t } = useTranslation();
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refundPaymentId, setRefundPaymentId] = useState<string | null>(null);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [refundFull, setRefundFull] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (status) params.set("status", status);
      const res = await fetch(`/api/admin/financeiro/pagamentos?${params}`, {
        credentials: "include",
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error?.message ?? "Falha");
      setRows(json.data.payments);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro");
    } finally {
      setLoading(false);
    }
  }, [q, status]);

  useEffect(() => {
    void load();
  }, [load]);

  async function executeRefund() {
    if (!refundPaymentId) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/financeiro/estornos", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentId: refundPaymentId,
          full: refundFull,
          amount: refundFull ? undefined : Number(refundAmount),
          reason: refundReason,
          action: "execute",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error?.message ?? "Falha no estorno");
      setRefundPaymentId(null);
      setRefundReason("");
      setRefundAmount("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro no estorno");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 p-4 md:p-6">
      <AdminPageHeader
        title="Pagamentos"
        description={t("adm.adminFinanceiroPagamentosPanel.pagamentosMercadoPagoEstornoTotal")}
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Financeiro", href: "/admin/financeiro" },
          { label: "Pagamentos" },
        ]}
      >
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/financeiro/estornos">Estornos</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/financeiro/conciliacao">{t("adm.adminFinanceiroPagamentosPanel.conciliacao")}</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/mercado-pago/eventos">Hub MP</Link>
          </Button>
        </div>
      </AdminPageHeader>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("adm.adminFinanceiroPagamentosPanel.filtros")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Input
            placeholder={t("adm.adminFinanceiroPagamentosPanel.buscarIdPedidoReferencia")}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="max-w-xs"
          />
          <select
            className="rounded border px-2 py-2 text-sm"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Status"
          >
            <option value="">{t("adm.adminFinanceiroPagamentosPanel.todos")}</option>
            <option value="APPROVED">APPROVED</option>
            <option value="PENDING">PENDING</option>
            <option value="PARTIALLY_REFUNDED">PARTIALLY_REFUNDED</option>
            <option value="REFUNDED">REFUNDED</option>
            <option value="REJECTED">REJECTED</option>
            <option value="CANCELLED">CANCELLED</option>
            <option value="CHARGED_BACK">CHARGED_BACK</option>
          </select>
          <Button type="button" onClick={() => void load()} disabled={loading}>
            Atualizar
          </Button>
        </CardContent>
      </Card>

      {error ? (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      ) : null}

      <div className="overflow-x-auto rounded border">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/40">
            <tr>
              <th className="p-2">{t("adm.adminFinanceiroPagamentosPanel.pedido")}</th>
              <th className="p-2">Cliente</th>
              <th className="p-2">{t("adm.adminFinanceiroPagamentosPanel.parceiro")}</th>
              <th className="p-2">Pricing</th>
              <th className="p-2">{t("adm.adminFinanceiroPagamentosPanel.valor")}</th>
              <th className="p-2">EccoPet</th>
              <th className="p-2">{t("adm.adminFinanceiroPagamentosPanel.parceiroR")}</th>
              <th className="p-2">{t("adm.adminFinanceiroPagamentosPanel.metodo")}</th>
              <th className="p-2">Status</th>
              <th className="p-2">{t("adm.adminFinanceiroPagamentosPanel.reembolsavel")}</th>
              <th className="p-2">{t("adm.adminFinanceiroPagamentosPanel.acoes")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t">
                <td className="p-2">
                  <Link className="underline" href={`/admin/financeiro/conciliacao?orderId=${r.orderId}`}>
                    #{r.orderNumber}
                  </Link>
                </td>
                <td className="p-2">{r.clientName}</td>
                <td className="p-2">{r.partnerName ?? "—"}</td>
                <td className="p-2">{r.pricingVersion ?? "—"}</td>
                <td className="p-2">R$ {r.amount.toFixed(2)}</td>
                <td className="p-2">R$ {(r.eccopetRevenue ?? 0).toFixed(2)}</td>
                <td className="p-2">R$ {(r.partnerAmount ?? 0).toFixed(2)}</td>
                <td className="p-2">{r.paymentMethod ?? "—"}</td>
                <td className="p-2">{r.status}</td>
                <td className="p-2">R$ {r.refundableBalance.toFixed(2)}</td>
                <td className="p-2">
                  {r.refundableBalance > 0 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setRefundPaymentId(r.id);
                        setRefundFull(true);
                        setRefundAmount(String(r.refundableBalance));
                      }}
                    >
                      Estornar
                    </Button>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && rows.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">{t("adm.adminFinanceiroPagamentosPanel.nenhumPagamento")}</p>
        ) : null}
      </div>

      {refundPaymentId ? (
        <Card className="border-amber-300">
          <CardHeader>
            <CardTitle className="text-base">{t("adm.adminFinanceiroPagamentosPanel.confirmarEstorno")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={refundFull}
                onChange={(e) => setRefundFull(e.target.checked)}
              />
              {t("adm.adminFinanceiroPagamentosPanel.estornoTotalDoSaldo")}
            </label>
            {!refundFull ? (
              <Input
                type="number"
                step="0.01"
                min="0.01"
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                aria-label={t("adm.adminFinanceiroPagamentosPanel.valorParcial")}
              />
            ) : null}
            <Input
              placeholder={t("adm.adminFinanceiroPagamentosPanel.motivoObrigatorio")}
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              {t("adm.adminFinanceiroPagamentosPanel.estoqueNaoEDevolvidoAutomaticamente")}
            </p>
            <div className="flex gap-2">
              <Button type="button" disabled={busy || refundReason.length < 5} onClick={() => void executeRefund()}>
                {t("adm.adminFinanceiroPagamentosPanel.confirmarEstorno")}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setRefundPaymentId(null)}>
                {t("adm.adminFinanceiroPagamentosPanel.cancelar")}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

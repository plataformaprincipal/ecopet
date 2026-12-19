"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "@/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { AdminPageHeader } from "./ui/admin-page-header";

type Row = {
  id: string;
  amount: number;
  status: string;
  statusDetail: string | null;
  txid: string | null;
  createdAt: string;
  approvedAt: string | null;
  cancelledAt: string | null;
  reference: string | null;
  order: { id: string; orderNumber: number; status: string; total: number; customerName: string | null; customerEmail: string | null };
};

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const parseAmount = (v: string) => Number(v.replace(/\./g, "").replace(",", "."));

export function AdminPixDiretoPanel() {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<"PENDING" | "ALL">("PENDING");
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [forms, setForms] = useState<Record<string, { reference: string; amount: string; reason: string }>>({});

  const load = useCallback(async () => {
    setError("");
    const res = await fetch(`/api/admin/financeiro/pix-direto?status=${filter}`, { credentials: "include" });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      setError(data?.error?.message ?? t("adminPixDirect.loadError"));
      return;
    }
    setRows(data.data.payments as Row[]);
  }, [filter, t]);

  useEffect(() => {
    void load();
  }, [load]);

  function formOf(id: string, amount: number) {
    return forms[id] ?? { reference: "", amount: amount.toFixed(2).replace(".", ","), reason: "" };
  }

  async function act(row: Row, action: "confirm" | "reject") {
    const f = formOf(row.id, row.amount);
    setBusyId(row.id);
    setError("");
    setNotice("");
    const body =
      action === "confirm"
        ? { action, reference: f.reference.trim(), receivedAmount: parseAmount(f.amount) }
        : { action, reason: f.reason.trim() };
    const res = await fetch(`/api/admin/financeiro/pix-direto/${row.id}`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => null);
    setBusyId(null);
    if (!res.ok || !data?.success) {
      setError(data?.error?.message ?? t("adminPixDirect.actionError"));
      return;
    }
    setNotice(action === "confirm" ? t("adminPixDirect.confirmed") : t("adminPixDirect.rejected"));
    void load();
  }

  return (
    <div className="space-y-4 p-6">
      <AdminPageHeader title={t("adminPixDirect.title")} description={t("adminPixDirect.description")} />
      <div className="flex gap-2">
        <Button variant={filter === "PENDING" ? "default" : "outline"} onClick={() => setFilter("PENDING")}>
          {t("adminPixDirect.pending")}
        </Button>
        <Button variant={filter === "ALL" ? "default" : "outline"} onClick={() => setFilter("ALL")}>
          {t("adminPixDirect.all")}
        </Button>
      </div>
      {error ? (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="text-sm text-ecopet-green" role="status">
          {notice}
        </p>
      ) : null}
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">{t("adminPixDirect.empty")}</p> : null}
      {rows.map((row) => {
        const f = formOf(row.id, row.amount);
        const pending = row.status === "PENDING" || row.status === "IN_PROCESS";
        const set = (patch: Partial<typeof f>) => setForms((all) => ({ ...all, [row.id]: { ...f, ...patch } }));
        return (
          <Card key={row.id} className="rounded-2xl">
            <CardContent className="space-y-2 p-4 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <p className="font-semibold">
                  #{row.order.orderNumber} · {brl(row.amount)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {new Date(row.createdAt).toLocaleString("pt-BR")} · {row.status}
                </p>
              </div>
              <p>
                {row.order.customerName ?? "—"} {row.order.customerEmail ? `· ${row.order.customerEmail}` : ""}
              </p>
              <p>
                {t("adminPixDirect.txid")}: <span className="font-mono">{row.txid ?? "—"}</span>
              </p>
              {row.reference ? (
                <p>
                  {t("adminPixDirect.reference")}: <span className="font-mono">{row.reference}</span>
                </p>
              ) : null}
              {pending ? (
                <div className="grid gap-2 sm:grid-cols-[1fr_140px_auto]">
                  <Input
                    placeholder={t("adminPixDirect.referencePlaceholder")}
                    value={f.reference}
                    onChange={(e) => set({ reference: e.target.value })}
                    aria-label={t("adminPixDirect.reference")}
                  />
                  <Input
                    inputMode="decimal"
                    value={f.amount}
                    onChange={(e) => set({ amount: e.target.value })}
                    aria-label={t("adminPixDirect.receivedAmount")}
                  />
                  <Button disabled={busyId === row.id || f.reference.trim().length < 6} onClick={() => void act(row, "confirm")}>
                    {t("adminPixDirect.confirm")}
                  </Button>
                  <Input
                    placeholder={t("adminPixDirect.reasonPlaceholder")}
                    value={f.reason}
                    onChange={(e) => set({ reason: e.target.value })}
                    aria-label={t("adminPixDirect.reason")}
                  />
                  <span />
                  <Button
                    variant="outline"
                    disabled={busyId === row.id || f.reason.trim().length < 3}
                    onClick={() => void act(row, "reject")}
                  >
                    {t("adminPixDirect.reject")}
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

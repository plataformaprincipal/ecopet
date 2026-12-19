"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useTranslation } from "@/providers/i18n-provider";
import type { TranslationKey } from "@/lib/i18n/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminPageHeader } from "./ui/admin-page-header";

type Kind = "PAYABLE" | "RECEIVABLE";
type CostCenter = { id: string; code: string; name: string; active: boolean; departmentId: string | null };
type Row = {
  id: string;
  description: string;
  amount: number;
  amountCents: number | null;
  dueDate: string;
  status: string;
  category: string | null;
  vendorRef?: string | null;
  payerRef?: string | null;
  documentRef: string | null;
  attachmentUrl: string | null;
  settledAt: string | null;
  paymentMethod: string | null;
  reversalOfId: string | null;
  reversalReason: string | null;
  costCenter: { code: string; name: string } | null;
};
type Summary = { openCount: number; openCents: number; overdueCount: number; overdueCents: number; settledNetCents: number };
type Pending = { id: string; action: "settle" | "cancel" | "reverse"; value: string } | null;

const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const centsOf = (r: Row) => r.amountCents ?? Math.round(r.amount * 100);
const toCents = (v: string) => Math.round(Number(v.replace(/\./g, "").replace(",", ".")) * 100);

export function AdminContasPagarReceberPanel() {
  const { t } = useTranslation();
  const [kind, setKind] = useState<Kind>("PAYABLE");
  const [status, setStatus] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [costCenters, setCostCenters] = useState<CostCenter[]>([]);
  const [allCostCenters, setAllCostCenters] = useState<CostCenter[]>([]);
  const [departments, setDepartments] = useState<Array<{ id: string; name: string }>>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Pending>(null);
  const [form, setForm] = useState({
    description: "",
    amount: "",
    dueDate: "",
    competenceDate: "",
    category: "OUTROS",
    costCenterId: "",
    counterparty: "",
    documentRef: "",
    attachmentUrl: "",
    notes: "",
  });
  const [cc, setCc] = useState({ code: "", name: "", departmentId: "" });

  const fail = useCallback((code?: string) => setError(t("erp.apar.error", { code: code ?? "ERRO" })), [t]);

  const load = useCallback(async () => {
    setError("");
    const qs = new URLSearchParams({ kind, ...(status ? { status } : {}) });
    const [res, ccRes] = await Promise.all([
      fetch(`/api/admin/financeiro/contas?${qs}`, { credentials: "include" }),
      fetch("/api/admin/financeiro/centros-custo", { credentials: "include" }),
    ]);
    const json = await res.json().catch(() => null);
    const ccJson = await ccRes.json().catch(() => null);
    if (!res.ok || !json?.success) return fail(json?.error?.code);
    setRows(json.data.rows);
    setSummary(json.data.summary);
    setCategories(json.data.categories);
    setCostCenters(json.data.costCenters);
    if (ccJson?.success) {
      setAllCostCenters(ccJson.data.costCenters);
      setDepartments(ccJson.data.departments);
    }
  }, [kind, status, fail]);

  useEffect(() => {
    void load();
  }, [load]);

  async function post(url: string, body: unknown, method = "POST") {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        fail(json?.error?.code);
        return false;
      }
      await load();
      return true;
    } finally {
      setBusy(false);
    }
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const amountCents = toCents(form.amount);
    if (!Number.isFinite(amountCents) || amountCents <= 0) return fail("INVALID_AMOUNT");
    const ok = await post("/api/admin/financeiro/contas", {
      kind,
      description: form.description,
      amountCents,
      dueDate: new Date(`${form.dueDate}T12:00:00`).toISOString(),
      competenceDate: form.competenceDate ? new Date(`${form.competenceDate}T12:00:00`).toISOString() : null,
      category: form.category,
      costCenterId: form.costCenterId || null,
      counterparty: form.counterparty || null,
      documentRef: form.documentRef || null,
      attachmentUrl: form.attachmentUrl || null,
      notes: form.notes || null,
    });
    if (ok) setForm((f) => ({ ...f, description: "", amount: "", documentRef: "", attachmentUrl: "", notes: "" }));
  }

  async function confirmPending() {
    if (!pending) return;
    const body =
      pending.action === "settle"
        ? { action: "settle", kind, paymentMethod: pending.value }
        : { action: pending.action, kind, reason: pending.value };
    const ok = await post(`/api/admin/financeiro/contas/${pending.id}`, body);
    if (ok) setPending(null);
  }

  const settledLabel = kind === "PAYABLE" ? "PAID" : "RECEIVED";
  const statuses = ["OPEN", settledLabel, "CANCELED", "REVERSED", "REVERSAL"];

  return (
    <div className="space-y-4 p-6">
      <AdminPageHeader title={t("erp.apar.title")} description={t("erp.apar.description")} />
      <div className="text-sm">
        <Link href="/admin/financeiro" className="underline">
          {t("erp.apar.back")}
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(["PAYABLE", "RECEIVABLE"] as Kind[]).map((k) => (
          <Button key={k} variant={kind === k ? "default" : "outline"} size="sm" onClick={() => { setKind(k); setStatus(""); setPending(null); }}>
            {t(k === "PAYABLE" ? "erp.apar.payable" : "erp.apar.receivable")}
          </Button>
        ))}
        <select className="h-9 rounded-md border bg-background px-2 text-sm" value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t("erp.apar.status")}>
          <option value="">{t("erp.apar.filterAll")}</option>
          {statuses.map((s) => (
            <option key={s} value={s}>{t(`erp.apar.st.${s}` as TranslationKey)}</option>
          ))}
        </select>
        {(["csv", "xlsx"] as const).map((f) => (
          <a key={f} className="text-sm underline" href={`/api/admin/financeiro/contas?kind=${kind}${status ? `&status=${status}` : ""}&format=${f}`}>
            {t("erp.export.as", { format: f.toUpperCase() })}
          </a>
        ))}
      </div>

      {error ? <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p> : null}

      {summary ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">{t("erp.apar.openTotal")} ({summary.openCount})</p><p className="text-xl font-semibold">{brl(summary.openCents)}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">{t("erp.apar.overdue")} ({summary.overdueCount})</p><p className="text-xl font-semibold">{brl(summary.overdueCents)}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">{t("erp.apar.settledMonth")}</p><p className="text-xl font-semibold">{brl(summary.settledNetCents)}</p></CardContent></Card>
        </div>
      ) : null}

      <Card>
        <CardHeader><CardTitle className="text-base">{t("erp.apar.new")}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={create} className="grid gap-3 md:grid-cols-3">
            <label className="text-sm md:col-span-2">{t("erp.apar.descriptionField")}<Input required minLength={3} maxLength={500} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
            <label className="text-sm">{t("erp.apar.amount")}<Input required inputMode="decimal" placeholder="0,00" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
            <label className="text-sm">{t("erp.apar.dueDate")}<Input required type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></label>
            <label className="text-sm">{t("erp.apar.competence")}<Input type="date" value={form.competenceDate} onChange={(e) => setForm({ ...form, competenceDate: e.target.value })} /></label>
            <label className="text-sm">{t("erp.apar.category")}
              <select className="mt-1 h-9 w-full rounded-md border bg-background px-2" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {categories.map((c) => <option key={c} value={c}>{t(`erp.apar.cat.${c}` as TranslationKey)}</option>)}
              </select>
            </label>
            <label className="text-sm">{t("erp.apar.costCenter")}
              <select className="mt-1 h-9 w-full rounded-md border bg-background px-2" value={form.costCenterId} onChange={(e) => setForm({ ...form, costCenterId: e.target.value })}>
                <option value="">{t("erp.apar.none")}</option>
                {costCenters.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
              </select>
            </label>
            <label className="text-sm">{t(kind === "PAYABLE" ? "erp.apar.counterpartyPayable" : "erp.apar.counterpartyReceivable")}<Input maxLength={200} value={form.counterparty} onChange={(e) => setForm({ ...form, counterparty: e.target.value })} /></label>
            <label className="text-sm">{t("erp.apar.documentRef")}<Input maxLength={200} value={form.documentRef} onChange={(e) => setForm({ ...form, documentRef: e.target.value })} /></label>
            <label className="text-sm md:col-span-2">{t("erp.apar.attachmentUrl")}<Input type="url" maxLength={1000} value={form.attachmentUrl} onChange={(e) => setForm({ ...form, attachmentUrl: e.target.value })} /></label>
            <label className="text-sm md:col-span-3">{t("erp.apar.notes")}<Input maxLength={2000} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
            <div><Button type="submit" disabled={busy}>{t("erp.apar.save")}</Button></div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          {rows.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">{t("erp.apar.empty")}</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="p-2">{t("erp.apar.dueDate")}</th>
                  <th className="p-2">{t("erp.apar.descriptionField")}</th>
                  <th className="p-2">{t("erp.apar.category")}</th>
                  <th className="p-2">{t("erp.apar.costCenter")}</th>
                  <th className="p-2 text-right">{t("erp.apar.amount")}</th>
                  <th className="p-2">{t("erp.apar.status")}</th>
                  <th className="p-2">{t("erp.apar.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t align-top">
                    <td className="p-2 whitespace-nowrap">{new Date(r.dueDate).toLocaleDateString("pt-BR")}</td>
                    <td className="p-2">
                      {r.description}
                      {r.vendorRef || r.payerRef ? <span className="block text-xs text-muted-foreground">{r.vendorRef ?? r.payerRef}</span> : null}
                      {r.documentRef ? <span className="block text-xs text-muted-foreground">{r.documentRef}</span> : null}
                      {r.attachmentUrl ? <a className="block text-xs underline" href={r.attachmentUrl} target="_blank" rel="noreferrer noopener">{t("erp.apar.attachmentUrl")}</a> : null}
                      {r.reversalReason ? <span className="block text-xs text-muted-foreground">{r.reversalReason}</span> : null}
                    </td>
                    <td className="p-2">{r.category ? t(`erp.apar.cat.${r.category}` as TranslationKey) : "—"}</td>
                    <td className="p-2">{r.costCenter ? r.costCenter.code : "—"}</td>
                    <td className={`p-2 text-right tabular-nums ${centsOf(r) < 0 ? "text-destructive" : ""}`}>{brl(centsOf(r))}</td>
                    <td className="p-2">{t(`erp.apar.st.${r.status}` as TranslationKey)}</td>
                    <td className="p-2">
                      {pending?.id === r.id ? (
                        <div className="flex min-w-64 flex-col gap-2">
                          <Input
                            autoFocus
                            placeholder={t(pending.action === "settle" ? "erp.apar.paymentMethodPrompt" : "erp.apar.reasonPrompt")}
                            value={pending.value}
                            onChange={(e) => setPending({ ...pending, value: e.target.value })}
                          />
                          <div className="flex gap-2">
                            <Button size="sm" disabled={busy || pending.value.trim().length < (pending.action === "settle" ? 2 : 10)} onClick={confirmPending}>
                              {t(pending.action === "settle" ? "erp.apar.settle" : pending.action === "cancel" ? "erp.apar.cancel" : "erp.apar.reverse")}
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => setPending(null)}>✕</Button>
                          </div>
                        </div>
                      ) : r.status === "OPEN" ? (
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => setPending({ id: r.id, action: "settle", value: "" })}>{t("erp.apar.settle")}</Button>
                          <Button size="sm" variant="outline" onClick={() => setPending({ id: r.id, action: "cancel", value: "" })}>{t("erp.apar.cancel")}</Button>
                        </div>
                      ) : r.status === settledLabel ? (
                        <Button size="sm" variant="outline" onClick={() => setPending({ id: r.id, action: "reverse", value: "" })}>{t("erp.apar.reverse")}</Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("erp.cc.title")}</CardTitle>
          <p className="text-xs text-muted-foreground">{t("erp.cc.hint")}</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <form
            className="grid gap-2 md:grid-cols-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await post("/api/admin/financeiro/centros-custo", { code: cc.code, name: cc.name, departmentId: cc.departmentId || null });
              if (ok) setCc({ code: "", name: "", departmentId: "" });
            }}
          >
            <Input required placeholder={t("erp.cc.code")} maxLength={20} value={cc.code} onChange={(e) => setCc({ ...cc, code: e.target.value })} />
            <Input required placeholder={t("erp.cc.name")} maxLength={120} value={cc.name} onChange={(e) => setCc({ ...cc, name: e.target.value })} />
            <select className="h-9 rounded-md border bg-background px-2 text-sm" value={cc.departmentId} onChange={(e) => setCc({ ...cc, departmentId: e.target.value })} aria-label={t("erp.cc.department")}>
              <option value="">{t("erp.cc.department")}: {t("erp.apar.none")}</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <Button type="submit" disabled={busy}>{t("erp.cc.add")}</Button>
          </form>
          <ul className="divide-y text-sm">
            {allCostCenters.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2">
                <span><strong>{c.code}</strong> · {c.name} <span className="text-xs text-muted-foreground">({t(c.active ? "erp.cc.active" : "erp.cc.inactive")})</span></span>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => post("/api/admin/financeiro/centros-custo", { id: c.id, active: !c.active }, "PATCH")}>
                  {t(c.active ? "erp.cc.deactivate" : "erp.cc.activate")}
                </Button>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import { useCallback } from "react";
import { useTranslation } from "@/providers/i18n-provider";
import type { TranslationKey } from "@/lib/i18n/types";

export type ApiResult<T> = { ok: true; data: T } | { ok: false; code: string; message: string; status: number };

export async function api<T>(url: string, init?: { method?: string; body?: unknown; headers?: Record<string, string> }): Promise<ApiResult<T>> {
  try {
    const form = init?.body instanceof FormData;
    const res = await fetch(url, {
      method: init?.method ?? (init?.body ? "POST" : "GET"),
      credentials: "include",
      cache: "no-store",
      headers: { ...(init?.body && !form ? { "Content-Type": "application/json" } : {}), ...init?.headers },
      body: init?.body ? (form ? (init.body as FormData) : JSON.stringify(init.body)) : undefined,
    });
    const j = await res.json().catch(() => null);
    if (j?.success) return { ok: true, data: j.data as T };
    return { ok: false, code: j?.error?.code ?? "ERROR", message: j?.error?.message ?? "", status: res.status };
  } catch {
    return { ok: false, code: "NETWORK", message: "", status: 0 };
  }
}

/** Tradução com chave montada em tempo de execução. */
export function useTk() {
  const { t, locale } = useTranslation();
  const tk = useCallback((k: string, p?: Record<string, string>) => t(k as TranslationKey, p), [t]);
  const money = useCallback((cents: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "BRL" }).format(cents / 100), [locale]);
  const day = useCallback((v: string | null) => (v ? new Date(v).toLocaleDateString(locale) : ""), [locale]);
  /** Mensagem do servidor quando houver; senão, erro genérico traduzido. */
  const err = useCallback((r: { message: string }) => r.message || tk("offers.error"), [tk]);
  return { tk, locale, money, day, err };
}

export const inputClass = "h-11 w-full rounded-[var(--radius-sm)] border border-border bg-background px-3 text-sm";

export function Notice({ tone = "info", children }: { tone?: "info" | "error" | "success"; children: React.ReactNode }) {
  const cls = tone === "error" ? "border-ep-danger/40 text-ep-danger" : tone === "success" ? "border-ep-success/40 text-ep-success" : "border-border text-muted-foreground";
  return <p role={tone === "error" ? "alert" : "status"} className={`rounded-[var(--radius-sm)] border px-3 py-2 text-sm ${cls}`}>{children}</p>;
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="font-medium">{label}</span>
      {children}
    </label>
  );
}

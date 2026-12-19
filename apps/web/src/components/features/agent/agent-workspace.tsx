"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Bot,
  CheckCircle2,
  CircleAlert,
  Clock,
  Coins,
  Download,
  FileText,
  Loader2,
  Plus,
  Send,
  ShieldCheck,
  Volume2,
  Wrench,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/providers/i18n-provider";
import type { TranslationKey } from "@/lib/i18n/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { VoiceMicButton } from "@/components/features/voice/voice-mic-button";
import { SpeakButton } from "@/components/features/voice/speak-button";
import { renderRich } from "@/components/features/eccopet-ai/ai-message-bubble";
import { MercadoPagoCheckout } from "@/components/features/marketplace/mercado-pago-checkout";
import { ManualPixCheckout } from "@/components/features/marketplace/manual-pix-checkout";
import { useFoundationSession } from "@/hooks/use-foundation-session";
import type { AgentOffer, AgentOverview, AgentRunView, AgentStepView } from "./types";

const ACTIVE = new Set(["RUNNING", "AWAITING_APPROVAL"]);
const POLL_MS = 1500;
const VOICE_REPLY_KEY = "eccopet.agent.voiceReply";

const SUGGESTIONS: Record<string, string[]> = {
  USER: ["agent.suggest.user.1", "agent.suggest.user.2", "agent.suggest.user.3", "agent.suggest.user.4"],
  FINANCE: ["agent.suggest.FINANCE.1", "agent.suggest.FINANCE.2", "agent.suggest.FINANCE.3"],
  COMMERCIAL: ["agent.suggest.COMMERCIAL.1", "agent.suggest.COMMERCIAL.2", "agent.suggest.COMMERCIAL.3"],
  ACCOUNTING: ["agent.suggest.ACCOUNTING.1", "agent.suggest.ACCOUNTING.2", "agent.suggest.ACCOUNTING.3"],
  IT: ["agent.suggest.IT.1", "agent.suggest.IT.2", "agent.suggest.IT.3"],
  OPERATIONS: ["agent.suggest.OPERATIONS.1", "agent.suggest.OPERATIONS.2", "agent.suggest.OPERATIONS.3"],
};

function statusVariant(s: string): "success" | "warning" | "destructive" | "secondary" | "verified" {
  if (s === "COMPLETED" || s === "DONE" || s === "APPROVED") return "success";
  if (s === "AWAITING_APPROVAL") return "warning";
  if (s === "FAILED" || s === "REJECTED") return "destructive";
  if (s === "RUNNING") return "verified";
  return "secondary";
}

function summarizeParams(input: unknown): Array<[string, string]> {
  if (!input || typeof input !== "object") return [];
  return Object.entries(input as Record<string, unknown>)
    .slice(0, 8)
    .map(([k, v]) => [k, typeof v === "string" ? v.slice(0, 240) : JSON.stringify(v).slice(0, 240)]);
}

async function api<T>(url: string, init?: RequestInit): Promise<{ ok: boolean; data?: T; code?: string; message?: string }> {
  try {
    const res = await fetch(url, { cache: "no-store", ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
    const json = (await res.json().catch(() => null)) as { success?: boolean; data?: T; error?: { code?: string; message?: string } } | null;
    if (!res.ok || !json?.success) return { ok: false, code: json?.error?.code ?? `HTTP_${res.status}`, message: json?.error?.message };
    return { ok: true, data: json.data };
  } catch {
    return { ok: false, code: "NETWORK" };
  }
}

export function AgentWorkspace({ scope, embedded }: { scope: "USER" | "CORPORATE"; embedded?: boolean }) {
  const { t, locale } = useTranslation();
  const tk = useCallback((k: string, p?: Record<string, string>) => t(k as TranslationKey, p), [t]);
  const [overview, setOverview] = useState<AgentOverview | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [department, setDepartment] = useState<string>("FINANCE");
  const [run, setRun] = useState<AgentRunView | null>(null);
  const [goal, setGoal] = useState("");
  const [sending, setSending] = useState(false);
  const [deciding, setDeciding] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [voiceReply, setVoiceReply] = useState(false);
  const [lastInputVoice, setLastInputVoice] = useState(false);
  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setVoiceReply(typeof window !== "undefined" && window.localStorage.getItem(VOICE_REPLY_KEY) === "1");
  }, []);

  const loadOverview = useCallback(async () => {
    const res = await api<AgentOverview>(`/api/agent/overview?scope=${scope}`);
    if (res.ok && res.data) {
      setOverview(res.data);
      setLoadError(false);
      if (scope === "CORPORATE" && res.data.departments.length && !res.data.departments.includes(department)) {
        setDepartment(res.data.departments[0]);
      }
    } else setLoadError(true);
  }, [scope, department]);

  useEffect(() => {
    void loadOverview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope]);

  const poll = useCallback(
    (id: string) => {
      if (pollRef.current) clearTimeout(pollRef.current);
      pollRef.current = setTimeout(async () => {
        const res = await api<AgentRunView>(`/api/agent/runs/${id}`);
        if (res.ok && res.data) {
          setRun(res.data);
          if (res.data.status === "RUNNING") poll(id);
          else void loadOverview();
        } else poll(id);
      }, POLL_MS);
    },
    [loadOverview]
  );

  useEffect(() => () => {
    if (pollRef.current) clearTimeout(pollRef.current);
  }, []);

  const openRun = useCallback(
    async (id: string) => {
      setError(null);
      const res = await api<AgentRunView>(`/api/agent/runs/${id}`);
      if (res.ok && res.data) {
        setRun(res.data);
        setLastInputVoice(false);
        if (res.data.status === "RUNNING") poll(id);
      }
    },
    [poll]
  );

  const submit = useCallback(
    async (text: string, mode: "text" | "voice") => {
      const g = text.trim();
      if (!g || sending) return;
      setSending(true);
      setError(null);
      setLastInputVoice(mode === "voice");
      const res = await api<AgentRunView>("/api/agent/runs", {
        method: "POST",
        body: JSON.stringify({ goal: g, scope, department: scope === "CORPORATE" ? department : null, inputMode: mode, locale }),
      });
      setSending(false);
      if (res.ok && res.data) {
        setGoal("");
        setRun(res.data);
        if (ACTIVE.has(res.data.status)) poll(res.data.id);
        void loadOverview();
      } else {
        setError(res.code ?? "AGENT_ERROR");
        void loadOverview();
      }
    },
    [sending, scope, department, locale, poll, loadOverview]
  );

  const decide = useCallback(
    async (step: AgentStepView, decision: "approve" | "reject") => {
      if (!run) return;
      setDeciding(step.id);
      const res = await api<AgentRunView>(`/api/agent/runs/${run.id}/steps/${step.id}`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      setDeciding(null);
      if (res.ok && res.data) {
        setRun(res.data);
        poll(res.data.id);
      } else setError(res.code ?? "AGENT_ERROR");
    },
    [run, poll]
  );

  const cancel = useCallback(async () => {
    if (!run) return;
    const res = await api<AgentRunView>(`/api/agent/runs/${run.id}/cancel`, { method: "POST" });
    if (res.ok && res.data) {
      setRun(res.data);
      void loadOverview();
    }
  }, [run, loadOverview]);

  const toggleVoiceReply = () => {
    const next = !voiceReply;
    setVoiceReply(next);
    window.localStorage.setItem(VOICE_REPLY_KEY, next ? "1" : "0");
  };

  const suggestions = SUGGESTIONS[scope === "CORPORATE" ? department : "USER"] ?? [];
  const disabled = overview ? !overview.enabled : false;
  const runs = overview?.runs ?? [];
  const working = run ? ACTIVE.has(run.status) : false;
  const answerStep = useMemo(() => run?.steps.find((s) => s.kind === "ANSWER"), [run]);

  const errorText = (code: string) => {
    const known = ["INSUFFICIENT_CREDITS", "AGENT_DISABLED", "AGENT_BUDGET_EXCEEDED", "FORBIDDEN", "DEPARTMENT_DISABLED", "RATE_LIMIT", "AI_NOT_CONFIGURED", "TIMEOUT"];
    return tk(known.includes(code) ? `agent.error.${code}` : "agent.error.generic");
  };

  return (
    <div className={cn("grid gap-4 lg:grid-cols-[260px_1fr]", embedded ? "" : "mx-auto w-full max-w-6xl p-4 sm:p-6")}>
      {/* Histórico */}
      <aside className="order-2 space-y-3 lg:order-1">
        <Button variant="outline" className="w-full justify-start gap-2" onClick={() => { setRun(null); setError(null); }}>
          <Plus className="h-4 w-4" aria-hidden /> {tk("agent.newTask")}
        </Button>
        <div className="rounded-2xl border border-[var(--ep-border)] bg-[var(--ep-bg-elevated)] p-2">
          <p className="px-2 pb-2 pt-1 text-xs font-semibold uppercase tracking-wide text-[var(--ep-fg-subtle)]">{tk("agent.history")}</p>
          {runs.length === 0 ? (
            <p className="px-2 pb-2 text-sm text-[var(--ep-fg-muted)]">{tk("agent.historyEmpty")}</p>
          ) : (
            <ul className="max-h-[50vh] space-y-1 overflow-y-auto">
              {runs.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => void openRun(r.id)}
                    className={cn(
                      "w-full rounded-xl px-2 py-2 text-left text-sm transition hover:bg-[var(--ep-bg-muted)]",
                      run?.id === r.id && "bg-[var(--ep-bg-muted)]"
                    )}
                  >
                    <span className="line-clamp-2 font-medium">{r.title}</span>
                    <span className="mt-1 flex items-center gap-2 text-xs text-[var(--ep-fg-muted)]">
                      <Badge variant={statusVariant(r.status)}>{tk(`agent.status.${r.status}`)}</Badge>
                      {r.department ? tk(`agent.dept.${r.department}`) : null}
                      {r.inputMode === "voice" ? <Volume2 className="h-3 w-3" aria-label={tk("agent.voiceInput")} /> : null}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {scope === "USER" && overview ? <AgentCreditsPanel overview={overview} tk={tk} onPaid={() => void loadOverview()} /> : null}
      </aside>

      {/* Área principal */}
      <section className="order-1 flex min-h-[60vh] flex-col rounded-3xl border border-[var(--ep-border)] bg-[var(--ep-bg-elevated)] lg:order-2">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ep-border)] px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-ecopet-green to-emerald-600 text-white">
              <Bot className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <h1 className="font-display text-lg font-bold">{tk(scope === "CORPORATE" ? "agent.corporateTitle" : "agent.title")}</h1>
              <p className="text-xs text-[var(--ep-fg-muted)]">{tk(scope === "CORPORATE" ? "agent.corporateSubtitle" : "agent.subtitle")}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {scope === "USER" && overview?.balance != null ? (
              <Badge variant="premium" className="gap-1">
                <Coins className="h-3.5 w-3.5" aria-hidden />
                {tk("agent.credits.balance", { n: String(overview.balance) })}
              </Badge>
            ) : null}
            {overview?.voiceEnabled ? (
              <button
                type="button"
                onClick={toggleVoiceReply}
                aria-pressed={voiceReply}
                className={cn(
                  "inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-xs transition",
                  voiceReply ? "border-ecopet-green bg-ecopet-green/10 text-ecopet-green" : "border-[var(--ep-border)] text-[var(--ep-fg-muted)]"
                )}
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden /> {tk("agent.voiceReply")}
              </button>
            ) : null}
          </div>
        </header>

        {scope === "CORPORATE" && overview ? (
          <nav className="flex flex-wrap gap-2 border-b border-[var(--ep-border)] px-4 py-2" aria-label={tk("agent.departments")}>
            {overview.departments.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDepartment(d)}
                aria-pressed={department === d}
                className={cn(
                  "rounded-xl px-3 py-1.5 text-sm font-medium transition",
                  department === d ? "bg-ecopet-green text-white" : "bg-[var(--ep-bg-muted)] text-[var(--ep-fg-muted)] hover:text-[var(--ep-fg)]"
                )}
              >
                {tk(`agent.dept.${d}`)}
              </button>
            ))}
          </nav>
        ) : null}

        <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
          {loadError ? <p className="text-sm text-ep-danger">{tk("agent.loadError")}</p> : null}
          {disabled ? (
            <p className="rounded-2xl bg-ep-warning/10 p-3 text-sm text-ep-warning">{tk("agent.error.AGENT_DISABLED")}</p>
          ) : null}

          {!run ? (
            <div className="space-y-4 py-6 text-center">
              <p className="mx-auto max-w-lg text-sm text-[var(--ep-fg-muted)]">{tk(scope === "CORPORATE" ? "agent.emptyCorporate" : "agent.empty")}</p>
              <div className="flex flex-wrap justify-center gap-2">
                {suggestions.map((k) => (
                  <button
                    key={k}
                    type="button"
                    disabled={disabled || sending}
                    onClick={() => void submit(tk(k), "text")}
                    className="rounded-xl border border-ecopet-green/30 bg-ecopet-green/5 px-3 py-1.5 text-xs font-medium text-ecopet-green transition hover:bg-ecopet-green/10 disabled:opacity-50"
                  >
                    {tk(k)}
                  </button>
                ))}
              </div>
              <p className="flex items-center justify-center gap-1 text-xs text-[var(--ep-fg-subtle)]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> {tk("agent.safetyNote")}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="ml-auto max-w-[85%] rounded-3xl rounded-tr-md bg-ecopet-green px-4 py-3 text-sm text-white">
                {run.goal}
              </div>

              <ol className="space-y-2">
                {run.steps
                  .filter((s) => s.kind !== "ANSWER")
                  .map((s) => (
                    <StepRow key={s.id} step={s} tk={tk} deciding={deciding === s.id} onDecide={decide} />
                  ))}
                {run.status === "RUNNING" ? (
                  <li className="flex items-center gap-2 text-sm text-[var(--ep-fg-muted)]" role="status">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> {tk("agent.working")}
                  </li>
                ) : null}
              </ol>

              {run.answer || answerStep ? (
                <div className="max-w-[90%] space-y-2 rounded-3xl rounded-tl-md border border-[var(--ep-border)] bg-[var(--ep-bg)] px-4 py-3 text-sm leading-relaxed">
                  <div className="space-y-1.5">{renderRich(run.answer ?? "")}</div>
                  {overview?.voiceEnabled ? (
                    <SpeakButton key={run.id} text={run.answer ?? ""} module="agent-voice" autoPlay={voiceReply || lastInputVoice} />
                  ) : null}
                </div>
              ) : null}

              {run.deliverables.length ? (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ep-fg-subtle)]">{tk("agent.deliverables")}</p>
                  {run.deliverables.map((d) => (
                    <a
                      key={d.id}
                      href={d.href}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--ep-border)] px-3 py-2 text-sm transition hover:border-ecopet-green"
                    >
                      <span className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-ecopet-green" aria-hidden /> {d.title}
                        <Badge variant="secondary">{d.kind === "csv" ? "CSV" : "Markdown"}</Badge>
                      </span>
                      <Download className="h-4 w-4" aria-label={tk("agent.download")} />
                    </a>
                  ))}
                </div>
              ) : null}

              {run.error ? <p className="text-sm text-ep-danger">{errorText(run.error)}</p> : null}

              <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--ep-fg-muted)]">
                <Badge variant={statusVariant(run.status)}>{tk(`agent.status.${run.status}`)}</Badge>
                {run.scope === "USER" && !ACTIVE.has(run.status) ? (
                  <span>{tk("agent.credits.charged", { n: String(run.creditsCharged) })}</span>
                ) : null}
                {typeof run.costUsd === "number" ? <span>US$ {run.costUsd.toFixed(4)}</span> : null}
                {working ? (
                  <button type="button" onClick={() => void cancel()} className="underline hover:text-[var(--ep-fg)]">
                    {tk("agent.cancel")}
                  </button>
                ) : null}
              </div>
            </div>
          )}

          {error ? (
            <p className="rounded-2xl bg-ep-danger/10 p-3 text-sm text-ep-danger" role="alert">
              {errorText(error)}
            </p>
          ) : null}
        </div>

        {/* Composer */}
        <form
          className="border-t border-[var(--ep-border)] p-3"
          onSubmit={(e) => {
            e.preventDefault();
            void submit(goal, "text");
          }}
        >
          <div className="flex items-end gap-2 rounded-3xl border border-[var(--ep-border)] bg-[var(--ep-bg)] p-2">
            <label htmlFor="agent-goal" className="sr-only">
              {tk("agent.placeholder")}
            </label>
            <textarea
              id="agent-goal"
              rows={1}
              value={goal}
              maxLength={4000}
              disabled={disabled || sending}
              onChange={(e) => setGoal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void submit(goal, "text");
                }
              }}
              placeholder={tk(scope === "CORPORATE" ? "agent.placeholderCorporate" : "agent.placeholder")}
              className="max-h-40 min-h-[2.5rem] flex-1 resize-none bg-transparent px-2 py-2 text-sm focus:outline-none disabled:opacity-60"
            />
            {overview?.voiceEnabled ? (
              <VoiceMicButton module="agent-voice" disabled={disabled || sending} onText={(text) => void submit(text, "voice")} />
            ) : null}
            <button
              type="submit"
              disabled={disabled || sending || !goal.trim()}
              aria-label={tk("agent.send")}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-ecopet-green text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-[var(--ep-bg-muted)] disabled:text-[var(--ep-fg-subtle)]"
            >
              {sending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <Send className="h-5 w-5" aria-hidden />}
            </button>
          </div>
          {scope === "USER" && overview ? (
            <p className="mt-2 px-2 text-[11px] text-[var(--ep-fg-subtle)]">
              {tk("agent.credits.howItWorks", {
                run: String(overview.pricing.creditsPerRun),
                tool: String(overview.pricing.creditsPerTool),
                doc: String(overview.pricing.creditsPerDeliverable),
                max: String(overview.pricing.maxRunCredits),
              })}
            </p>
          ) : null}
        </form>
      </section>
    </div>
  );
}

function StepRow({
  step,
  tk,
  deciding,
  onDecide,
}: {
  step: AgentStepView;
  tk: (k: string, p?: Record<string, string>) => string;
  deciding: boolean;
  onDecide: (s: AgentStepView, d: "approve" | "reject") => void;
}) {
  const icon =
    step.status === "AWAITING_APPROVAL" ? (
      <Clock className="h-4 w-4 text-ep-warning" aria-hidden />
    ) : step.status === "FAILED" || step.status === "REJECTED" ? (
      <XCircle className="h-4 w-4 text-ep-danger" aria-hidden />
    ) : step.kind === "ERROR" ? (
      <CircleAlert className="h-4 w-4 text-ep-danger" aria-hidden />
    ) : step.kind === "DELIVERABLE" ? (
      <FileText className="h-4 w-4 text-ecopet-green" aria-hidden />
    ) : step.status === "RUNNING" ? (
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
    ) : step.kind === "TOOL" ? (
      <Wrench className="h-4 w-4 text-ecopet-green" aria-hidden />
    ) : (
      <CheckCircle2 className="h-4 w-4 text-ecopet-green" aria-hidden />
    );

  const label = step.toolName ? tk("agent.step.tool", { name: step.toolName }) : tk(`agent.step.${step.kind}`);

  return (
    <li className="rounded-2xl border border-[var(--ep-border)] px-3 py-2 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          {icon}
          <span className="truncate font-medium">{label}</span>
        </span>
        <Badge variant={statusVariant(step.status)}>{tk(`agent.stepStatus.${step.status}`)}</Badge>
      </div>
      {step.status === "AWAITING_APPROVAL" ? (
        <div className="mt-2 space-y-2 rounded-xl bg-ep-warning/10 p-3">
          <p className="flex items-center gap-1 text-xs font-semibold text-ep-warning">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> {tk("agent.approval.title")}
          </p>
          <p className="text-xs text-[var(--ep-fg-muted)]">{step.title}</p>
          {summarizeParams(step.input).length ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
              {summarizeParams(step.input).map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="font-medium text-[var(--ep-fg-muted)]">{k}</dt>
                  <dd className="break-words">{v}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          <div className="flex gap-2">
            <Button size="sm" variant="success" disabled={deciding} onClick={() => onDecide(step, "approve")}>
              {deciding ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              {tk("agent.approval.approve")}
            </Button>
            <Button size="sm" variant="outline" disabled={deciding} onClick={() => onDecide(step, "reject")}>
              {tk("agent.approval.reject")}
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  );
}

function AgentCreditsPanel({
  overview,
  tk,
  onPaid,
}: {
  overview: AgentOverview;
  tk: (k: string, p?: Record<string, string>) => string;
  onPaid: () => void;
}) {
  const { user } = useFoundationSession();
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pay, setPay] = useState<{ orderId: string; total: number; credits: number } | null>(null);
  const [pixDirect, setPixDirect] = useState(false);
  useEffect(() => {
    fetch("/api/checkout/pix-direto")
      .then((r) => r.json())
      .then((j) => setPixDirect(Boolean(j?.data?.enabled)))
      .catch(() => setPixDirect(false));
  }, []);
  const credits = overview.offers.filter((o) => o.family === "CRD");
  const plans = overview.offers.filter((o) => o.family !== "CRD");

  async function buy(o: AgentOffer) {
    setMessage(null);
    if (o.family !== "CRD") {
      window.location.href = "/eccopet/plano";
      return;
    }
    setBusy(o.sku);
    const res = await fetch("/api/agent/credits/purchase", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({ sku: o.sku }),
    });
    const json = (await res.json().catch(() => null)) as {
      success?: boolean;
      data?: { orderId: string; total: number; credits: number };
      error?: { code?: string };
    } | null;
    setBusy(null);
    if (json?.success && json.data) {
      setPay(json.data);
      return;
    }
    const code = json?.error?.code;
    setMessage(
      tk(code === "NOT_SELLABLE" ? "agent.credits.notSellable" : code === "CHECKOUT_DISABLED" ? "agent.credits.checkoutDisabled" : "agent.credits.checkoutPending")
    );
  }

  const Row = ({ o }: { o: AgentOffer }) => (
    <li className="flex items-center justify-between gap-2 py-1.5 text-sm">
      <span>
        <span className="font-medium">{o.name}</span>
        <span className="block text-xs text-[var(--ep-fg-muted)]">{o.priceLabel}</span>
      </span>
      {o.sellable ? (
        <Button size="sm" variant="outline" disabled={busy === o.sku} onClick={() => void buy(o)}>
          {busy === o.sku ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
          {tk("agent.credits.buy")}
        </Button>
      ) : (
        <Badge variant="secondary">{tk("agent.credits.soon")}</Badge>
      )}
    </li>
  );

  return (
    <div className="space-y-2 rounded-2xl border border-[var(--ep-border)] bg-[var(--ep-bg-elevated)] p-3">
      <p className="flex items-center gap-1 text-sm font-semibold">
        <Coins className="h-4 w-4 text-ecopet-green" aria-hidden /> {tk("agent.credits.title")}
      </p>
      <p className="text-xs text-[var(--ep-fg-muted)]">
        {tk("agent.credits.monthly", { free: String(overview.pricing.freeMonthlyCredits), plan: String(overview.pricing.planMonthlyCredits) })}{" "}
        <Link href="/eccopet/plano" className="text-ecopet-green underline">
          {tk("agent.credits.planLink")}
        </Link>
      </p>
      <details>
        <summary className="cursor-pointer text-xs font-medium text-ecopet-green">{tk("agent.credits.packs")}</summary>
        <ul className="divide-y divide-[var(--ep-border)]">{credits.map((o) => <Row key={o.sku} o={o} />)}</ul>
      </details>
      <details>
        <summary className="cursor-pointer text-xs font-medium text-ecopet-green">{tk("agent.credits.plans")}</summary>
        <ul className="divide-y divide-[var(--ep-border)]">{plans.map((o) => <Row key={o.sku} o={o} />)}</ul>
      </details>
      {pay ? (
        <div className="space-y-2 rounded-xl border border-ecopet-green/30 p-2">
          <p className="text-xs font-medium">{tk("agent.credits.paying", { n: String(pay.credits) })}</p>
          {pixDirect ? (
            <>
              <ManualPixCheckout
                ensureOrder={async () => ({ id: pay.orderId, total: pay.total })}
                onSubmitted={() => setMessage(tk("agent.credits.pixSubmitted"))}
              />
              <p className="text-xs text-[var(--ep-fg-muted)]">{tk("agent.credits.orMercadoPago")}</p>
            </>
          ) : null}
          <MercadoPagoCheckout
            orderId={pay.orderId}
            amount={pay.total}
            payerEmail={user?.email ?? ""}
            onPaid={() => {
              setPay(null);
              setMessage(tk("agent.credits.paid"));
              // Os créditos entram quando o pagamento é confirmado (webhook).
              setTimeout(onPaid, 3000);
            }}
            onCancel={() => setPay(null)}
          />
        </div>
      ) : null}
      {message ? <p className="text-xs text-[var(--ep-fg-muted)]" role="status">{message}</p> : null}
    </div>
  );
}

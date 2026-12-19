"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "@/providers/i18n-provider";
import type { TranslationKey } from "@/lib/i18n/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AdminPageHeader } from "@/components/features/admin/ui/admin-page-header";
import { AgentWorkspace } from "./agent-workspace";

type Settings = {
  enabled: boolean;
  userAgentEnabled: boolean;
  corporateAgentEnabled: boolean;
  voiceEnabled: boolean;
  freeMonthlyCredits: number;
  planMonthlyCredits: number;
  creditsPerRun: number;
  creditsPerTool: number;
  creditsPerDeliverable: number;
  maxStepsPerRun: number;
  monthlyUserBudgetUsd: number;
  monthlyCorporateBudgetUsd: number;
  disabledTools: string[];
  departments: string[];
};
type ToolInfo = { name: string; scope: string; sensitive: boolean; description: string };
type Metrics = {
  budgets: { user: number; corporate: number };
  byScope: Array<{ scope: string; runs: number; costUsd: number; credits: number; tokens: number }>;
  byDepartment: Array<{ department: string | null; runs: number; costUsd: number }>;
  byStatus: Array<{ status: string; runs: number }>;
  credits: Array<{ kind: string; entries: number; total: number }>;
  voice: { requests: number; costUsd: number };
  pendingApprovals: number;
};
type AdminRun = {
  id: string;
  scope: string;
  department: string | null;
  title: string;
  status: string;
  inputMode: string;
  creditsCharged: number;
  costUsd: number;
  model: string | null;
  error: string | null;
  createdAt: string;
  user: { name: string; email: string; role: string };
  steps: Array<{ toolName: string | null; status: string; sensitive: boolean }>;
};
type McpServer = {
  id: string;
  slug: string;
  name: string;
  url: string;
  authEnvVar: string | null;
  authConfigured: boolean | null;
  enabled: boolean;
  scope: string;
  departments: string[] | null;
  safeTools: string[] | null;
  tools: Array<{ name: string; description?: string }>;
};

const DEPARTMENTS = ["FINANCE", "COMMERCIAL", "ACCOUNTING", "IT", "OPERATIONS"];

async function call<T>(url: string, init?: RequestInit) {
  const res = await fetch(url, { cache: "no-store", ...init, headers: { "Content-Type": "application/json" } });
  const json = (await res.json().catch(() => null)) as { success?: boolean; data?: T; error?: { message?: string } } | null;
  return { ok: Boolean(res.ok && json?.success), data: json?.data, message: json?.error?.message };
}

export function AdminAgentPanel() {
  const { t } = useTranslation();
  const tk = useCallback((k: string, p?: Record<string, string>) => t(k as TranslationKey, p), [t]);
  return (
    <div>
      <AdminPageHeader
        title={tk("agent.admin.title")}
        description={tk("agent.admin.description")}
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "EccoPet Agent" }]}
      />
      <Tabs defaultValue="agent" className="space-y-4 p-4 sm:p-6">
        <TabsList className="flex h-auto flex-wrap justify-start">
          {["agent", "governance", "costs", "runs", "mcp", "credits"].map((v) => (
            <TabsTrigger key={v} value={v}>
              {tk(`agent.admin.tab.${v}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="agent">
          <AgentWorkspace scope="CORPORATE" embedded />
        </TabsContent>
        <TabsContent value="governance">
          <GovernanceTab tk={tk} />
        </TabsContent>
        <TabsContent value="costs">
          <CostsTab tk={tk} />
        </TabsContent>
        <TabsContent value="runs">
          <RunsTab tk={tk} />
        </TabsContent>
        <TabsContent value="mcp">
          <McpTab tk={tk} />
        </TabsContent>
        <TabsContent value="credits">
          <CreditsTab tk={tk} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

type Tk = (k: string, p?: Record<string, string>) => string;

function GovernanceTab({ tk }: { tk: Tk }) {
  const [s, setS] = useState<Settings | null>(null);
  const [tools, setTools] = useState<{ user: ToolInfo[]; corporate: ToolInfo[] } | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    void call<{ settings: Settings; tools: { user: ToolInfo[]; corporate: ToolInfo[] } }>("/api/admin/agent/settings").then((r) => {
      if (r.data) {
        setS(r.data.settings);
        setTools(r.data.tools);
      }
    });
  }, []);

  if (!s) return <p className="text-sm text-muted-foreground">{tk("common.loading")}</p>;

  const toggle = (k: keyof Settings) => setS({ ...s, [k]: !s[k] });
  const num = (k: keyof Settings, v: string) => setS({ ...s, [k]: Number(v) });
  const toggleTool = (name: string) =>
    setS({ ...s, disabledTools: s.disabledTools.includes(name) ? s.disabledTools.filter((x) => x !== name) : [...s.disabledTools, name] });
  const toggleDept = (d: string) =>
    setS({ ...s, departments: s.departments.includes(d) ? s.departments.filter((x) => x !== d) : [...s.departments, d] });

  async function save() {
    setSaved(null);
    const r = await call<{ settings: Settings }>("/api/admin/agent/settings", { method: "PUT", body: JSON.stringify(s) });
    if (r.data) setS(r.data.settings);
    setSaved(r.ok ? tk("agent.admin.saved") : r.message ?? tk("agent.error.generic"));
  }

  const switches: Array<keyof Settings> = ["enabled", "userAgentEnabled", "corporateAgentEnabled", "voiceEnabled"];
  const numbers: Array<keyof Settings> = [
    "freeMonthlyCredits",
    "planMonthlyCredits",
    "creditsPerRun",
    "creditsPerTool",
    "creditsPerDeliverable",
    "maxStepsPerRun",
    "monthlyUserBudgetUsd",
    "monthlyCorporateBudgetUsd",
  ];

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="grid gap-4 p-4 sm:grid-cols-2">
          {switches.map((k) => (
            <label key={k} className="flex items-center justify-between gap-3 text-sm">
              <span>{tk(`agent.admin.field.${k}`)}</span>
              <Switch checked={Boolean(s[k])} onCheckedChange={() => toggle(k)} />
            </label>
          ))}
          {numbers.map((k) => (
            <label key={k} className="block text-sm">
              <span>{tk(`agent.admin.field.${k}`)}</span>
              <Input type="number" min={0} step={k.endsWith("Usd") ? "0.01" : "1"} value={String(s[k])} onChange={(e) => num(k, e.target.value)} className="mt-1" />
            </label>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardContent className="space-y-2 p-4">
          <p className="text-sm font-semibold">{tk("agent.departments")}</p>
          <div className="flex flex-wrap gap-3">
            {DEPARTMENTS.map((d) => (
              <label key={d} className="flex items-center gap-2 text-sm">
                <Switch checked={s.departments.includes(d)} onCheckedChange={() => toggleDept(d)} />
                {tk(`agent.dept.${d}`)}
              </label>
            ))}
          </div>
        </CardContent>
      </Card>
      {tools ? (
        <Card>
          <CardContent className="space-y-3 p-4">
            <p className="text-sm font-semibold">{tk("agent.admin.tools")}</p>
            <p className="text-xs text-muted-foreground">{tk("agent.admin.toolsHint")}</p>
            {(["user", "corporate"] as const).map((g) => (
              <div key={g} className="space-y-1">
                <p className="text-xs font-semibold uppercase text-muted-foreground">{tk(`agent.admin.toolsGroup.${g}`)}</p>
                {tools[g].map((tool) => (
                  <label key={`${g}-${tool.name}`} className="flex items-start justify-between gap-3 rounded-lg border p-2 text-sm">
                    <span>
                      <code className="text-xs">{tool.name}</code>{" "}
                      {tool.sensitive ? <Badge variant="warning">{tk("agent.admin.sensitive")}</Badge> : null}
                      <span className="block text-xs text-muted-foreground">{tool.description}</span>
                    </span>
                    <Switch checked={!s.disabledTools.includes(tool.name)} onCheckedChange={() => toggleTool(tool.name)} />
                  </label>
                ))}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
      <div className="flex items-center gap-3">
        <Button onClick={() => void save()}>{tk("common.save")}</Button>
        {saved ? <span className="text-sm text-muted-foreground" role="status">{saved}</span> : null}
      </div>
    </div>
  );
}

function CostsTab({ tk }: { tk: Tk }) {
  const [m, setM] = useState<Metrics | null>(null);
  useEffect(() => {
    void call<Metrics>("/api/admin/agent/metrics").then((r) => r.data && setM(r.data));
  }, []);
  if (!m) return <p className="text-sm text-muted-foreground">{tk("common.loading")}</p>;
  const scope = (s: string) => m.byScope.find((x) => x.scope === s);
  const tile = (label: string, value: string, hint?: string) => (
    <Card key={label}>
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-2xl font-bold">{value}</p>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </CardContent>
    </Card>
  );
  const usd = (n: number | undefined) => `US$ ${(n ?? 0).toFixed(2)}`;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {tile(tk("agent.admin.cost.user"), usd(scope("USER")?.costUsd), tk("agent.admin.cost.budget", { n: usd(m.budgets.user) }))}
        {tile(tk("agent.admin.cost.corporate"), usd(scope("CORPORATE")?.costUsd), tk("agent.admin.cost.budget", { n: usd(m.budgets.corporate) }))}
        {tile(tk("agent.admin.cost.voice"), usd(m.voice.costUsd), tk("agent.admin.cost.requests", { n: String(m.voice.requests) }))}
        {tile(tk("agent.admin.cost.pending"), String(m.pendingApprovals))}
      </div>
      <Card>
        <CardContent className="grid gap-4 p-4 md:grid-cols-3">
          <div>
            <p className="mb-2 text-sm font-semibold">{tk("agent.admin.cost.byDepartment")}</p>
            <ul className="space-y-1 text-sm">
              {m.byDepartment.map((d) => (
                <li key={d.department ?? "-"} className="flex justify-between">
                  <span>{d.department ? tk(`agent.dept.${d.department}`) : "—"}</span>
                  <span>{d.runs} · {usd(d.costUsd)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold">{tk("agent.admin.cost.byStatus")}</p>
            <ul className="space-y-1 text-sm">
              {m.byStatus.map((d) => (
                <li key={d.status} className="flex justify-between">
                  <span>{tk(`agent.status.${d.status}`)}</span>
                  <span>{d.runs}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold">{tk("agent.admin.cost.credits")}</p>
            <ul className="space-y-1 text-sm">
              {m.credits.map((d) => (
                <li key={d.kind} className="flex justify-between">
                  <span>{tk(`agent.creditKind.${d.kind}`)}</span>
                  <span>{d.total}</span>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function RunsTab({ tk }: { tk: Tk }) {
  const [rows, setRows] = useState<AdminRun[] | null>(null);
  const [scope, setScope] = useState("");
  useEffect(() => {
    void call<AdminRun[]>(`/api/admin/agent/runs${scope ? `?scope=${scope}` : ""}`).then((r) => setRows(r.data ?? []));
  }, [scope]);
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {["", "USER", "CORPORATE"].map((s) => (
          <Button key={s || "all"} size="sm" variant={scope === s ? "primary" : "outline"} onClick={() => setScope(s)}>
            {tk(`agent.admin.scope.${s || "ALL"}`)}
          </Button>
        ))}
      </div>
      {!rows ? (
        <p className="text-sm text-muted-foreground">{tk("common.loading")}</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs">
              <tr>
                <th className="p-2">{tk("agent.admin.col.when")}</th>
                <th className="p-2">{tk("agent.admin.col.user")}</th>
                <th className="p-2">{tk("agent.admin.col.task")}</th>
                <th className="p-2">{tk("agent.admin.col.tools")}</th>
                <th className="p-2">{tk("agent.admin.col.status")}</th>
                <th className="p-2 text-right">{tk("agent.admin.col.cost")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t align-top">
                  <td className="whitespace-nowrap p-2 text-xs">{new Date(r.createdAt).toLocaleString()}</td>
                  <td className="p-2 text-xs">
                    {r.user.name}
                    <span className="block text-muted-foreground">{r.user.role}</span>
                  </td>
                  <td className="p-2">
                    {r.title}
                    <span className="block text-xs text-muted-foreground">
                      {r.department ? tk(`agent.dept.${r.department}`) : tk("agent.admin.scope.USER")} · {r.inputMode}
                    </span>
                  </td>
                  <td className="p-2 text-xs">
                    {r.steps.filter((s) => s.toolName).map((s, i) => (
                      <code key={i} className={s.sensitive ? "mr-1 text-ep-warning" : "mr-1"}>
                        {s.toolName}
                      </code>
                    ))}
                  </td>
                  <td className="p-2">
                    <Badge variant={r.status === "COMPLETED" ? "success" : r.status === "FAILED" ? "destructive" : "secondary"}>
                      {tk(`agent.status.${r.status}`)}
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap p-2 text-right text-xs">
                    US$ {r.costUsd.toFixed(4)}
                    <span className="block text-muted-foreground">{tk("agent.credits.charged", { n: String(r.creditsCharged) })}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function McpTab({ tk }: { tk: Tk }) {
  const [rows, setRows] = useState<McpServer[]>([]);
  const [form, setForm] = useState({ slug: "", name: "", url: "", authEnvVar: "", scope: "CORPORATE" });
  const [msg, setMsg] = useState<string | null>(null);
  const load = useCallback(() => {
    void call<McpServer[]>("/api/admin/agent/mcp").then((r) => setRows(r.data ?? []));
  }, []);
  useEffect(load, [load]);

  async function create() {
    setMsg(null);
    const r = await call("/api/admin/agent/mcp", {
      method: "POST",
      body: JSON.stringify({ ...form, authEnvVar: form.authEnvVar || null }),
    });
    setMsg(r.ok ? tk("agent.admin.saved") : r.message ?? tk("agent.error.generic"));
    if (r.ok) {
      setForm({ slug: "", name: "", url: "", authEnvVar: "", scope: "CORPORATE" });
      load();
    }
  }
  async function patch(id: string, body: Record<string, unknown>) {
    await call(`/api/admin/agent/mcp/${id}`, { method: "PATCH", body: JSON.stringify(body) });
    load();
  }
  async function test(id: string) {
    setMsg(null);
    const r = await call<{ tools: unknown[] }>(`/api/admin/agent/mcp/${id}/test`, { method: "POST" });
    setMsg(r.ok ? tk("agent.admin.mcp.testOk", { n: String(r.data?.tools.length ?? 0) }) : r.message ?? tk("agent.error.generic"));
    load();
  }
  async function remove(id: string) {
    await call(`/api/admin/agent/mcp/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{tk("agent.admin.mcp.hint")}</p>
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          {(["slug", "name", "url", "authEnvVar"] as const).map((k) => (
            <label key={k} className="block text-sm">
              <span>{tk(`agent.admin.mcp.${k}`)}</span>
              <Input value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="mt-1" placeholder={k === "authEnvVar" ? "AGENT_MCP_..." : undefined} />
            </label>
          ))}
          <label className="block text-sm">
            <span>{tk("agent.admin.mcp.scope")}</span>
            <select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })} className="mt-1 h-10 w-full rounded-xl border bg-transparent px-2">
              {["CORPORATE", "USER", "BOTH"].map((s) => (
                <option key={s} value={s}>
                  {tk(`agent.admin.scope.${s}`)}
                </option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-2 lg:col-span-5">
            <Button onClick={() => void create()} disabled={!form.slug || !form.name || !form.url}>
              {tk("agent.admin.mcp.add")}
            </Button>
          </div>
        </CardContent>
      </Card>
      {msg ? <p className="text-sm text-muted-foreground" role="status">{msg}</p> : null}
      {rows.map((s) => (
        <Card key={s.id}>
          <CardContent className="space-y-2 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold">
                  {s.name} <code className="text-xs text-muted-foreground">{s.slug}</code>
                </p>
                <p className="text-xs text-muted-foreground">
                  {s.url} · {tk(`agent.admin.scope.${s.scope}`)}
                  {s.authEnvVar ? ` · ${s.authEnvVar} ${s.authConfigured ? "✓" : tk("agent.admin.mcp.missingEnv")}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-2 text-sm">
                  {tk("agent.admin.mcp.enabled")}
                  <Switch checked={s.enabled} onCheckedChange={(v) => void patch(s.id, { enabled: v })} />
                </label>
                <Button size="sm" variant="outline" onClick={() => void test(s.id)}>
                  {tk("agent.admin.mcp.test")}
                </Button>
                <Button size="sm" variant="destructive" onClick={() => void remove(s.id)}>
                  {tk("agent.admin.mcp.remove")}
                </Button>
              </div>
            </div>
            {s.tools.length ? (
              <ul className="space-y-1">
                {s.tools.map((tool) => {
                  const safe = (s.safeTools ?? []).includes(tool.name);
                  return (
                    <li key={tool.name} className="flex items-start justify-between gap-2 rounded-lg border p-2 text-xs">
                      <span>
                        <code>{tool.name}</code>
                        <span className="block text-muted-foreground">{tool.description}</span>
                      </span>
                      <label className="flex shrink-0 items-center gap-2">
                        {tk("agent.admin.mcp.noApproval")}
                        <Switch
                          checked={safe}
                          onCheckedChange={(v) =>
                            void patch(s.id, {
                              safeTools: v ? [...(s.safeTools ?? []), tool.name] : (s.safeTools ?? []).filter((x) => x !== tool.name),
                            })
                          }
                        />
                      </label>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">{tk("agent.admin.mcp.noTools")}</p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function CreditsTab({ tk }: { tk: Tk }) {
  const [email, setEmail] = useState("");
  const [amount, setAmount] = useState("10");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  async function grant() {
    setMsg(null);
    const r = await call<{ created: boolean; balance: number }>("/api/admin/agent/credits", {
      method: "POST",
      body: JSON.stringify({ email, amount: Number(amount), note, requestId: crypto.randomUUID() }),
    });
    setMsg(r.ok ? tk("agent.admin.credits.done", { n: String(r.data?.balance ?? 0) }) : r.message ?? tk("agent.error.generic"));
  }
  return (
    <Card>
      <CardContent className="grid gap-3 p-4 sm:grid-cols-3">
        <p className="text-sm text-muted-foreground sm:col-span-3">{tk("agent.admin.credits.hint")}</p>
        <label className="block text-sm">
          <span>{tk("agent.admin.credits.email")}</span>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1" />
        </label>
        <label className="block text-sm">
          <span>{tk("agent.admin.credits.amount")}</span>
          <Input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} className="mt-1" />
        </label>
        <label className="block text-sm">
          <span>{tk("agent.admin.credits.note")}</span>
          <Input value={note} onChange={(e) => setNote(e.target.value)} className="mt-1" />
        </label>
        <div className="flex items-center gap-3 sm:col-span-3">
          <Button onClick={() => void grant()} disabled={!email || note.trim().length < 5}>
            {tk("agent.admin.credits.grant")}
          </Button>
          {msg ? <span className="text-sm text-muted-foreground" role="status">{msg}</span> : null}
        </div>
      </CardContent>
    </Card>
  );
}

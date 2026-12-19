"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "@/providers/i18n-provider";
import type { TranslationKey } from "@/lib/i18n/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { AdminPageHeader } from "./ui/admin-page-header";

type Grants = Record<string, Record<string, boolean>>;
type Staff = {
  id: string;
  name: string;
  email: string;
  accountStatus: string;
  gestorProfile: { jobTitle: string; departmentId: string | null; employeeCode: string | null; hierarchyLevel: number } | null;
  access: { profile: string; overrides: Grants | null; active: boolean; notes: string | null } | null;
  effective: { mode: "LEGACY_FULL" | "NONE" | "PROFILE" | "INACTIVE"; profile: string | null; grants: Grants };
};
type Data = {
  me: { id: string; canConfigure: boolean; canEdit: boolean; canInvite: boolean; profile: string | null };
  staff: Staff[];
  departments: Array<{ id: string; name: string }>;
  profiles: string[];
  modules: string[];
  actions: string[];
  matrix: Record<string, Grants>;
};
type Invite = { id: string; email: string; profile: string; status: string; expiresAt: string };
type Draft = {
  id: string;
  jobTitle: string;
  departmentId: string;
  employeeCode: string;
  hierarchyLevel: number;
  profile: string;
  active: boolean;
  notes: string;
  grants: Grants;
};

function diff(base: Grants, grants: Grants): Grants {
  const out: Grants = {};
  for (const [m, acts] of Object.entries(grants)) {
    for (const [a, v] of Object.entries(acts)) {
      if ((base[m]?.[a] ?? false) !== v) (out[m] ??= {})[a] = v;
    }
  }
  return out;
}

export function AdminRhEquipePanel() {
  const { t } = useTranslation();
  const [data, setData] = useState<Data | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [invEmail, setInvEmail] = useState("");
  const [invProfile, setInvProfile] = useState("LEITURA");
  const [invMsg, setInvMsg] = useState("");

  const fail = useCallback((code?: string) => setError(t("erp.apar.error", { code: code ?? "ERRO" })), [t]);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/rh/equipe", { credentials: "include" });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) return fail(json?.error?.code);
    setData(json.data);
    const inv = await fetch("/api/admin/rh/convites", { credentials: "include" }).then((r) => r.json()).catch(() => null);
    if (inv?.success) setInvites(inv.data.invites);
  }, [fail]);

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setInvMsg("");
    try {
      const res = await fetch("/api/admin/rh/convites", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: invEmail.trim(), profile: invProfile }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) return fail(json?.error?.code);
      setInvMsg(t("erp.rh.inv.sent", { email: invEmail.trim() }));
      setInvEmail("");
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/rh/convites/${id}`, { method: "DELETE", credentials: "include" });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) return fail(json?.error?.code);
      await load();
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void load();
  }, [load]);

  function open(s: Staff) {
    if (!data) return;
    const profile = s.access?.profile ?? "ADMIN_FULL";
    const base = data.matrix[profile];
    const grants: Grants = JSON.parse(JSON.stringify(base));
    for (const [m, acts] of Object.entries(s.access?.overrides ?? {})) Object.assign((grants[m] ??= {}), acts);
    setDraft({
      id: s.id,
      jobTitle: s.gestorProfile?.jobTitle ?? "",
      departmentId: s.gestorProfile?.departmentId ?? "",
      employeeCode: s.gestorProfile?.employeeCode ?? "",
      hierarchyLevel: s.gestorProfile?.hierarchyLevel ?? 1,
      profile,
      active: s.access?.active ?? true,
      notes: s.access?.notes ?? "",
      grants,
    });
  }

  async function post(userId: string, body: unknown) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/rh/equipe/${userId}`, {
        method: "POST",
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

  const depName = (id: string | null | undefined) => data?.departments.find((d) => d.id === id)?.name ?? "—";
  const accessLabel = (s: Staff) =>
    s.effective.mode === "LEGACY_FULL"
      ? t("erp.rh.legacy")
      : s.effective.mode === "NONE"
        ? t("erp.rh.none")
        : s.effective.mode === "INACTIVE"
        ? t("erp.rh.inactive")
        : t(`erp.rh.p.${s.effective.profile}` as TranslationKey);

  return (
    <div className="space-y-4 p-6">
      <AdminPageHeader title={t("erp.rh.title")} description={t("erp.rh.description")} />
      <p className="text-xs text-muted-foreground">{t("erp.rh.enforcedNote")}</p>
      {error ? <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p> : null}
      {data && !data.me.canConfigure && !data.me.canEdit ? <p className="text-sm">{t("erp.rh.noPermission")}</p> : null}

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="p-2">{t("erp.rh.person")}</th>
                <th className="p-2">{t("erp.rh.jobTitle")}</th>
                <th className="p-2">{t("erp.rh.department")}</th>
                <th className="p-2">{t("erp.rh.access")}</th>
                <th className="p-2" />
              </tr>
            </thead>
            <tbody>
              {data?.staff.map((s) => (
                <tr key={s.id} className="border-t align-top">
                  <td className="p-2">
                    {s.name}
                    {s.id === data.me.id ? <span className="ml-1 text-xs text-muted-foreground">({t("erp.rh.you")})</span> : null}
                    <span className="block text-xs text-muted-foreground">{s.email}</span>
                  </td>
                  <td className="p-2">{s.gestorProfile?.jobTitle ?? "—"}</td>
                  <td className="p-2">{depName(s.gestorProfile?.departmentId)}</td>
                  <td className="p-2">{accessLabel(s)}</td>
                  <td className="p-2">
                    {data.me.canEdit || data.me.canConfigure ? (
                      <Button size="sm" variant="outline" onClick={() => open(s)}>{t("erp.rh.edit")}</Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {data?.me.canInvite ? (
        <Card>
          <CardContent className="space-y-3 p-4">
            <strong>{t("erp.rh.inv.title")}</strong>
            <p className="text-xs text-muted-foreground">{t("erp.rh.inv.hint")}</p>
            <form onSubmit={invite} className="flex flex-wrap items-end gap-2">
              <label className="text-sm">
                {t("erp.rh.inv.email")}
                <Input type="email" required maxLength={200} value={invEmail} onChange={(e) => setInvEmail(e.target.value)} />
              </label>
              <label className="text-sm">
                {t("erp.rh.profile")}
                <select className="block h-10 rounded-md border bg-background px-2" value={invProfile} onChange={(e) => setInvProfile(e.target.value)}>
                  {data.profiles
                    .filter((p) => data.me.profile === "SUPER_ADMIN" || (p !== "SUPER_ADMIN" && p !== "ADMIN_FULL"))
                    .map((p) => <option key={p} value={p}>{t(`erp.rh.p.${p}` as TranslationKey)}</option>)}
                </select>
              </label>
              <Button type="submit" disabled={busy || !invEmail.trim()}>{t("erp.rh.inv.send")}</Button>
            </form>
            {invMsg ? <p className="text-sm">{invMsg}</p> : null}
            <strong className="block pt-2 text-sm">{t("erp.rh.inv.list")}</strong>
            {invites.length === 0 ? <p className="text-sm text-muted-foreground">{t("erp.rh.inv.empty")}</p> : (
              <ul className="space-y-1 text-sm">
                {invites.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center gap-2">
                    <span>{i.email}</span>
                    <span className="text-muted-foreground">{t(`erp.rh.p.${i.profile}` as TranslationKey)}</span>
                    <span className="text-muted-foreground">{t(`erp.rh.inv.s.${i.status}` as TranslationKey)}</span>
                    {i.status === "PENDING" ? (
                      <>
                        <span className="text-xs text-muted-foreground">{t("erp.rh.inv.expires", { date: new Date(i.expiresAt).toLocaleDateString() })}</span>
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => void revoke(i.id)}>{t("erp.rh.inv.revoke")}</Button>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ) : null}

      {draft && data ? (
        <Card>
          <CardContent className="space-y-4 p-4">
            <div className="flex items-center justify-between">
              <strong>{data.staff.find((s) => s.id === draft.id)?.name}</strong>
              <Button size="sm" variant="outline" onClick={() => setDraft(null)}>{t("erp.rh.close")}</Button>
            </div>

            {data.me.canEdit ? (
              <div className="grid gap-2 md:grid-cols-5">
                <label className="text-sm md:col-span-2">{t("erp.rh.jobTitle")}<Input value={draft.jobTitle} maxLength={120} onChange={(e) => setDraft({ ...draft, jobTitle: e.target.value })} /></label>
                <label className="text-sm">{t("erp.rh.department")}
                  <select className="mt-1 h-9 w-full rounded-md border bg-background px-2" value={draft.departmentId} onChange={(e) => setDraft({ ...draft, departmentId: e.target.value })}>
                    <option value="">—</option>
                    {data.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </label>
                <label className="text-sm">{t("erp.rh.employeeCode")}<Input value={draft.employeeCode} maxLength={40} onChange={(e) => setDraft({ ...draft, employeeCode: e.target.value })} /></label>
                <label className="text-sm">{t("erp.rh.level")}<Input type="number" min={1} max={10} value={draft.hierarchyLevel} onChange={(e) => setDraft({ ...draft, hierarchyLevel: Number(e.target.value) || 1 })} /></label>
                <div>
                  <Button size="sm" disabled={busy || draft.jobTitle.trim().length < 2} onClick={() => post(draft.id, { action: "profile", jobTitle: draft.jobTitle, departmentId: draft.departmentId || null, employeeCode: draft.employeeCode || null, hierarchyLevel: draft.hierarchyLevel })}>
                    {t("erp.rh.saveProfile")}
                  </Button>
                </div>
              </div>
            ) : null}

            {data.me.canConfigure && draft.id !== data.me.id ? (
              <div className="space-y-3 border-t pt-3">
                <div className="flex flex-wrap items-end gap-3">
                  <label className="text-sm">{t("erp.rh.profile")}
                    <select
                      className="mt-1 h-9 rounded-md border bg-background px-2"
                      value={draft.profile}
                      onChange={(e) => setDraft({ ...draft, profile: e.target.value, grants: JSON.parse(JSON.stringify(data.matrix[e.target.value])) })}
                    >
                      {data.profiles.map((p) => <option key={p} value={p}>{t(`erp.rh.p.${p}` as TranslationKey)}</option>)}
                    </select>
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} />
                    {t("erp.rh.active")}
                  </label>
                </div>
                <p className="text-xs text-muted-foreground">{t("erp.rh.matrixHint")}</p>
                <div className="overflow-x-auto">
                  <table className="text-xs">
                    <thead>
                      <tr>
                        <th />
                        {data.actions.map((a) => <th key={a} className="px-1 py-1 font-normal">{t(`erp.rh.a.${a}` as TranslationKey)}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {data.modules.map((m) => (
                        <tr key={m} className="border-t">
                          <td className="pr-2">{t(`erp.rh.m.${m}` as TranslationKey)}</td>
                          {data.actions.map((a) => {
                            const base = data.matrix[draft.profile]?.[m]?.[a] ?? false;
                            const val = draft.grants[m]?.[a] ?? false;
                            return (
                              <td key={a} className={`px-1 text-center ${val !== base ? "bg-amber-500/20" : ""}`}>
                                <input
                                  type="checkbox"
                                  aria-label={`${m}.${a}`}
                                  checked={val}
                                  onChange={(e) => setDraft({ ...draft, grants: { ...draft.grants, [m]: { ...draft.grants[m], [a]: e.target.checked } } })}
                                />
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Input placeholder={t("erp.rh.notes")} maxLength={1000} value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => post(draft.id, { action: "access", profile: draft.profile, active: draft.active, notes: draft.notes || null, overrides: diff(data.matrix[draft.profile], draft.grants) })}
                  >
                    {t("erp.rh.saveAccess")}
                  </Button>
                  {data.staff.find((s) => s.id === draft.id)?.access ? (
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => post(draft.id, { action: "clear_access" })}>
                      {t("erp.rh.clearAccess")}
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api, inputClass, Notice, useTk } from "./shared";

type Group = { limits: { seats: number; units: number }; members: Array<{ id: string; name: string; email: string; role: string; active: boolean }>; units: Array<{ id: string; name: string; active: boolean }>; shared: Array<{ ownerId: string; name: string; memberId: string }> };

/** Pessoas com acesso compartilhado: família (só leitura) ou equipe do parceiro. */
export function GroupPanel({ kind }: { kind: "family" | "team" }) {
  const { tk, err } = useTk();
  const [g, setG] = useState<Group | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("viewer");
  const [unit, setUnit] = useState("");
  const [msg, setMsg] = useState("");
  const url = `/api/offers/group?kind=${kind}`;
  const load = useCallback(() => void api<Group>(url).then((r) => r.ok && setG(r.data)), [url]);
  useEffect(load, [load]);
  if (!g) return null;
  const send = async (body: unknown, method?: string) => { setMsg(""); const r = await api(url, { body, method }); if (!r.ok) setMsg(err(r)); load(); return r.ok; };
  return (
    <Card className="space-y-4 p-5 text-sm">
      <div><h2 className="font-semibold">{tk(`offers.group.${kind}Title`)}</h2><p className="text-muted-foreground">{tk(`offers.group.${kind}Help`)}</p></div>
      {msg && <Notice tone="error">{msg}</Notice>}
      <p>{tk("offers.group.seats", { used: String(g.members.length), total: String(g.limits.seats) })}</p>
      <ul className="space-y-1">{g.members.map((m) => <li key={m.id} className="flex items-center justify-between gap-2"><span>{m.name} · {m.email}{kind === "team" ? ` · ${tk(`offers.group.${m.role}`)}` : ""}{m.active ? "" : ` · ${tk("offers.group.paused")}`}</span><button type="button" className="min-h-[36px] text-xs text-ep-danger underline" onClick={() => void send({ memberId: m.id }, "DELETE")}>{tk("offers.form.remove")}</button></li>)}</ul>
      {g.members.length < g.limits.seats && (
        <form className="flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); if (await send({ email, role })) setEmail(""); }}>
          <Input type="email" required className="max-w-xs" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={tk("offers.group.email")} aria-label={tk("offers.group.email")} />
          {kind === "team" && <select className={`${inputClass} w-auto`} value={role} onChange={(e) => setRole(e.target.value)} aria-label={tk("offers.group.role")}><option value="viewer">{tk("offers.group.viewer")}</option><option value="editor">{tk("offers.group.editor")}</option></select>}
          <Button type="submit">{tk("offers.group.add")}</Button>
        </form>
      )}
      {kind === "team" && g.limits.units > 0 && (
        <div className="space-y-2"><h3 className="font-medium">{tk("offers.group.units", { used: String(g.units.length), total: String(g.limits.units) })}</h3>
          <ul>{g.units.map((u) => <li key={u.id}>{u.name}</li>)}</ul>
          {g.units.length < g.limits.units && <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await send({ unit })) setUnit(""); }}><Input required minLength={2} className="max-w-xs" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder={tk("offers.group.unitName")} aria-label={tk("offers.group.unitName")} /><Button type="submit">{tk("offers.group.addUnit")}</Button></form>}
        </div>
      )}
      {g.shared.length > 0 && <div><h3 className="font-medium">{tk("offers.group.sharedWithMe")}</h3><ul>{g.shared.map((s) => <li key={s.memberId} className="flex items-center justify-between"><span>{s.name}</span><button type="button" className="min-h-[36px] text-xs underline" onClick={() => void send({ memberId: s.memberId }, "DELETE")}>{tk("offers.group.leave")}</button></li>)}</ul></div>}
    </Card>
  );
}

type FamilyPet = { id: string; name: string; breed: string | null; weight: number | null; owner: string | null; vaccinations: Array<{ name: string; date: string; nextDue: string | null }> };
export function FamilyPets() {
  const { tk, day } = useTk();
  const [pets, setPets] = useState<FamilyPet[]>([]);
  useEffect(() => { void api<{ pets: FamilyPet[] }>("/api/offers/family-pets").then((r) => r.ok && setPets(r.data.pets)); }, []);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {pets.map((p) => (
        <Card key={p.id} className="space-y-2 p-5 text-sm">
          <h3 className="font-semibold">{p.name}</h3>
          <p className="text-xs text-muted-foreground">{[p.owner, p.breed, p.weight && `${p.weight} kg`].filter(Boolean).join(" · ")}</p>
          {p.vaccinations.length ? <ul>{p.vaccinations.map((v, i) => <li key={i}>{v.name}: {day(v.date)}{v.nextDue ? ` → ${day(v.nextDue)}` : ""}</li>)}</ul> : <p className="text-muted-foreground">{tk("offers.group.noVaccines")}</p>}
        </Card>
      ))}
    </div>
  );
}

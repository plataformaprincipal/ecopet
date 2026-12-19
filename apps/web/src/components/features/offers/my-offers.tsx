"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { PlanBenefits } from "@/lib/offers/plans";
import { api, Notice, useTk } from "./shared";

type Row = { id: string; sku: string; name: string; kind: string; status: string; endsAt: string | null; createdAt: string };
type Plan = { purchaseId: string; name: string; benefits: PlanBenefits; endsAt: string; windowEndsAt: string; docsLeft: number; adsLeft: number; toolUsesLeft: number };
type Data = { purchases: Row[]; plans: Plan[]; storage: { usedBytes: number; quotaBytes: number } };

export function statusVariant(s: string) {
  if (s === "DELIVERED" || s === "ACTIVE") return "success" as const;
  if (s === "FAILED" || s === "REFUNDED" || s === "CANCELLED") return "destructive" as const;
  if (s === "EXPIRED") return "secondary" as const;
  return "warning" as const;
}

export function MyOffers() {
  const { tk, day, err } = useTk();
  const [data, setData] = useState<Data | null>(null);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    void api<Data>("/api/offers/mine").then((r) => (r.ok ? setData(r.data) : setMsg(err(r))));
  }, [err]);
  if (msg) return <Notice tone="error">{msg}</Notice>;
  if (!data) return <p className="text-sm text-muted-foreground">{tk("offers.loading")}</p>;
  const gb = (b: number) => (b / 1024 ** 3).toFixed(2);
  return (
    <div className="space-y-6">
      {data.plans.map((p) => (
        <Card key={p.purchaseId} className="space-y-2 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold">{p.name}</h2>
            <span className="text-sm text-muted-foreground">{tk("offers.mine.until", { date: day(p.endsAt) })}</span>
          </div>
          <ul className="grid gap-1 text-sm sm:grid-cols-2">
            {p.benefits.toolUses > 0 && <li>{tk("offers.mine.toolUses", { left: String(p.toolUsesLeft), total: String(p.benefits.toolUses) })}</li>}
            {p.benefits.docs > 0 && <li>{tk("offers.mine.docs", { left: String(p.docsLeft), total: String(p.benefits.docs) })}</li>}
            {p.benefits.ads > 0 && <li>{tk("offers.mine.ads", { left: String(p.adsLeft), total: String(p.benefits.ads) })}</li>}
          </ul>
          <p className="text-xs text-muted-foreground">{tk("offers.mine.resets", { date: day(p.windowEndsAt) })}</p>
          <div className="flex flex-wrap gap-2">
            {p.benefits.features.includes("family") && <Button asChild size="sm" variant="outline"><Link href="/familia">{tk("offers.group.familyTitle")}</Link></Button>}
            {p.benefits.group === "PRO" && <Button asChild size="sm" variant="outline"><Link href="/partner/pro">{tk("offers.pro.title")}</Link></Button>}
            {p.benefits.features.includes("api") && <Button asChild size="sm" variant="outline"><Link href={`/minhas-ofertas/${p.purchaseId}`}>{tk("offers.api.title")}</Link></Button>}
          </div>
        </Card>
      ))}
      <p className="text-sm text-muted-foreground">{tk("offers.mine.storage", { used: gb(data.storage.usedBytes), total: gb(data.storage.quotaBytes) })}</p>
      {data.purchases.length === 0 ? (
        <Card className="space-y-3 p-6 text-center">
          <p className="text-sm">{tk("offers.mine.empty")}</p>
          <Button asChild><Link href="/ofertas">{tk("offers.storeTitle")}</Link></Button>
        </Card>
      ) : (
        <ul className="divide-y divide-border rounded-[var(--radius-md)] border border-border">
          {data.purchases.map((p) => (
            <li key={p.id}>
              <Link href={`/minhas-ofertas/${p.id}`} className="flex min-h-[56px] flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-muted/40">
                <span><span className="font-medium">{p.name}</span><span className="block text-xs text-muted-foreground">{day(p.createdAt)}{p.endsAt ? ` · ${tk("offers.mine.until", { date: day(p.endsAt) })}` : ""}</span></span>
                <Badge variant={statusVariant(p.status)}>{tk(`offers.status.${p.status}`)}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

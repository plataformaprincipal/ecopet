"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/providers/i18n-provider";
import { AI_PLAN_MONTHLY_USES, AI_PLAN_SKU } from "@/lib/ai-commerce/flags";
import { useAiAllowance } from "./use-ai-allowance";
import { useAiPlanPrice } from "./use-ai-plan-price";

type Pet = { id: string; name: string; species?: string | null; breed?: string | null };

/** /eccopet/plano: assinatura do plano único (vai para o checkout normal com Mercado Pago). */
export function AiPlanPage() {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const { allowance } = useAiAllowance();
  const price = useAiPlanPrice(locale);
  const [pets, setPets] = useState<Pet[] | null>(null);
  const [guest, setGuest] = useState(false);
  const [petId, setPetId] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    fetch("/api/ai-commerce/pets", { credentials: "include" })
      .then(async (r) => {
        if (r.status === 401) {
          setGuest(true);
          setPets([]);
          return;
        }
        const j = await r.json().catch(() => null);
        const list: Pet[] = j?.success ? j.data.pets : [];
        setPets(list);
        if (list.length) setPetId(list[0].id);
      })
      .catch(() => setPets([]));
  }, []);

  async function subscribe() {
    if (guest) {
      router.push(`/login?callbackUrl=${encodeURIComponent("/eccopet/plano")}`);
      return;
    }
    if (!petId) {
      router.push(`/onboarding/pet?callbackUrl=${encodeURIComponent("/eccopet/plano")}`);
      return;
    }
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/cart/items", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sku: AI_PLAN_SKU, petId }),
    }).catch(() => null);
    const json = res ? await res.json().catch(() => null) : null;
    setBusy(false);
    if (!res || !json?.success) {
      setMsg(json?.error?.message ?? t("aiplan.error"));
      return;
    }
    router.push("/checkout");
  }

  const included = ["aiplan.included1", "aiplan.included2", "aiplan.included3", "aiplan.included4"] as const;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 lg:py-12">
      <p className="text-sm">
        <Link href="/eccopet" className="text-ecopet-green hover:underline">
          EccoPet AI
        </Link>
      </p>
      <span className="mt-4 inline-block rounded-full bg-ecopet-green/10 px-3 py-1 text-xs font-semibold text-ecopet-green">
        {t("aiplan.badge")}
      </span>
      <h1 className="mt-2 font-display text-3xl font-bold text-zinc-900 dark:text-white">{t("aiplan.title")}</h1>
      <p className="mt-1 text-2xl font-semibold text-zinc-900 dark:text-white">{price ? t("aiplan.price", { price }) : "\u00a0"}</p>
      <p className="mt-3 text-zinc-600 dark:text-zinc-300">
        {t("aiplan.subtitle", { uses: String(AI_PLAN_MONTHLY_USES) })}
      </p>
      <ul className="mt-6 space-y-2">
        {included.map((k) => (
          <li key={k} className="flex gap-2 text-sm text-zinc-700 dark:text-zinc-200">
            <span aria-hidden className="text-ecopet-green">✓</span>
            {t(k)}
          </li>
        ))}
      </ul>

      {allowance?.plan ? (
        <p role="status" className="mt-6 rounded-xl bg-ecopet-green/10 p-4 text-sm font-medium text-ecopet-green">
          {t("aiplan.active", {
            remaining: String(allowance.plan.remaining),
            allowance: String(allowance.plan.allowance),
            date: new Date(allowance.plan.periodEnd).toLocaleDateString(locale),
          })}
        </p>
      ) : (
        <div className="mt-8 rounded-2xl border border-zinc-200 p-5 dark:border-white/10">
          {pets && pets.length > 1 ? (
            <div className="mb-4">
              <label htmlFor="plan-pet" className="block text-sm font-medium">
                {t("aiplan.petLabel")}
              </label>
              <select
                id="plan-pet"
                className="mt-2 w-full max-w-md rounded-[16px] border border-[var(--ep-border)] bg-[var(--ep-bg)] px-3 py-2"
                value={petId}
                onChange={(e) => setPetId(e.target.value)}
              >
                {pets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-zinc-500">{t("aiplan.petHint")}</p>
            </div>
          ) : null}
          <Button loading={busy} disabled={busy || pets === null} onClick={() => void subscribe()}>
            {guest ? t("aiplan.login") : pets && pets.length === 0 ? t("aiplan.addPet") : price ? t("aiplan.subscribe", { price }) : t("aiplan.subscribeNoPrice")}
          </Button>
          {allowance ? (
            <p className="mt-3 text-sm text-zinc-500">
              {t("aiplan.free", { count: String(allowance.freeRemaining), total: String(allowance.freeMonthly) })}
            </p>
          ) : null}
          {msg ? (
            <p role="alert" className="mt-3 text-sm text-red-600">
              {msg}
            </p>
          ) : null}
        </div>
      )}
      <p className="mt-6 text-xs text-zinc-500">{t("aiplan.disclaimer")}</p>
    </main>
  );
}

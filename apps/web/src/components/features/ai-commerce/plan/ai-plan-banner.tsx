"use client";

import Link from "next/link";
import { useTranslation } from "@/providers/i18n-provider";
import { AI_FREE_MONTHLY_USES } from "@/lib/ai-commerce/flags";
import { useAiAllowance } from "./use-ai-allowance";
import { useAiPlanPrice } from "./use-ai-plan-price";

/** Faixa no topo da loja EccoPet AI: usos grátis do mês e chamada para o plano. */
export function AiPlanBanner() {
  const { t, locale } = useTranslation();
  const { allowance, guest } = useAiAllowance();
  const price = useAiPlanPrice(locale);
  const total = String(AI_FREE_MONTHLY_USES);
  let status: string;
  if (allowance?.plan) {
    status = t("aiplan.active", {
      remaining: String(allowance.plan.remaining),
      allowance: String(allowance.plan.allowance),
      date: new Date(allowance.plan.periodEnd).toLocaleDateString(locale),
    });
  } else if (allowance) {
    status = t("aiplan.free", { count: String(allowance.freeRemaining), total });
  } else {
    status = t("aiplan.freeGuest", { total });
  }
  return (
    <section className="mx-auto mt-4 w-full max-w-6xl px-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-ecopet-green/30 bg-ecopet-green/5 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold text-zinc-900 dark:text-white">{price ? t("aiplan.bannerTitle", { price }) : t("aiplan.bannerTitleNoPrice")}</p>
          <p className="text-sm text-zinc-600 dark:text-zinc-300" role="status">
            {guest || allowance ? status : "\u00a0"}
          </p>
        </div>
        {!allowance?.plan ? (
          <Link
            href="/eccopet/plano"
            className="inline-flex shrink-0 items-center justify-center rounded-full bg-ecopet-green px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
          >
            {t("aiplan.seePlan")}
          </Link>
        ) : null}
      </div>
    </section>
  );
}

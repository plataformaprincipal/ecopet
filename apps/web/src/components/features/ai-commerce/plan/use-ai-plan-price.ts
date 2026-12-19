"use client";

import { useEffect, useState } from "react";
import { formatCurrency } from "@/lib/i18n/format";

/** Preço vigente do Plano EccoPet AI, lido do servidor (editável no Admin). null enquanto carrega. */
export function useAiPlanPrice(locale: string): string | null {
  const [cents, setCents] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/ai-commerce/products/plano")
      .then((r) => r.json())
      .then((j) => {
        const v = j?.success ? j.data?.price?.priceInCents : null;
        if (alive && typeof v === "number" && v > 0) setCents(v);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return cents == null ? null : formatCurrency(cents / 100, locale);
}

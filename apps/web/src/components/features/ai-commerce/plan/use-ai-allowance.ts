"use client";

import { useEffect, useState } from "react";

export type AiAllowanceView = {
  plan: { active: true; remaining: number; allowance: number; periodEnd: string } | null;
  freeRemaining: number;
  freeMonthly: number;
  freeResetsAt: string;
};

/** Saldo de IA do usuário logado; null para visitante ou enquanto carrega. */
export function useAiAllowance(): { allowance: AiAllowanceView | null; guest: boolean } {
  const [allowance, setAllowance] = useState<AiAllowanceView | null>(null);
  const [guest, setGuest] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch("/api/ai-commerce/allowance", { credentials: "include" })
      .then(async (r) => {
        if (!alive) return;
        if (r.status === 401) {
          setGuest(true);
          return;
        }
        const j = await r.json().catch(() => null);
        if (j?.success) setAllowance(j.data as AiAllowanceView);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return { allowance, guest };
}

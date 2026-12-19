"use client";

import { useEffect, useState } from "react";
import { api } from "./shared";

const ACCENT: Record<string, string> = { green: "bg-ecopet-green text-white", yellow: "bg-amber-300 text-zinc-900", blue: "bg-blue-700 text-white", purple: "bg-purple-700 text-white", rose: "bg-rose-700 text-white" };

/** Faixa personalizada do perfil (assinatura Perfil personalizado). */
export function ProfileTheme({ userId }: { userId: string }) {
  const [theme, setTheme] = useState<{ headline: string; accent: string; linkUrl: string | null } | null>(null);
  useEffect(() => { void api<{ theme: typeof theme }>(`/api/offers/profile-theme?userId=${encodeURIComponent(userId)}`).then((r) => r.ok && setTheme(r.data.theme)); }, [userId]);
  if (!theme) return null;
  const cls = `mb-4 block rounded-lg px-4 py-3 font-semibold ${ACCENT[theme.accent] ?? ACCENT.green}`;
  return theme.linkUrl ? <a className={cls} href={theme.linkUrl} target="_blank" rel="noopener noreferrer nofollow">{theme.headline}</a> : <p className={cls}>{theme.headline}</p>;
}

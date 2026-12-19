"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot } from "lucide-react";
import { useFoundationSession } from "@/hooks/use-foundation-session";
import { useTranslation } from "@/providers/i18n-provider";

const HIDDEN = ["/agent", "/admin/agent", "/login", "/cadastro", "/register", "/onboarding", "/auth"];

/** Acesso rápido ao EccoPet Agent em toda a plataforma (usuários logados). */
export function AgentFab() {
  const pathname = usePathname() ?? "";
  const { t } = useTranslation();
  const { isAuthenticated, role } = useFoundationSession();
  if (!isAuthenticated) return null;
  if (HIDDEN.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;
  const href = role === "ADMIN" && pathname.startsWith("/admin") ? "/admin/agent" : "/agent";
  return (
    <Link
      href={href}
      aria-label={t("agent.fab")}
      title={t("agent.fab")}
      className="ep-float-agent flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-ecopet-dark to-ecopet-green text-white shadow-xl shadow-ecopet-dark/30 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ecopet-green focus-visible:ring-offset-2"
    >
      <Bot className="h-6 w-6" aria-hidden />
    </Link>
  );
}

"use client";
import type React from "react";

import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useTranslation } from "@/providers/i18n-provider";
import { LanguageSelector } from "@/components/features/i18n/language-selector";
import { ThemeToggle } from "@/components/shared/theme/theme-toggle";
import { NotificationBell } from "@/components/features/notifications/notification-bell";
import { useFoundationSession } from "@/hooks/use-foundation-session";
import { LogoutButton } from "@/components/shared/auth/logout-button";

import type { TranslationKey } from "@/lib/i18n/types";

export function AppHeader({ title, titleKey }: { title?: React.ReactNode; titleKey?: TranslationKey }) {
  const { t } = useTranslation();
  const { isAuthenticated, loading } = useFoundationSession();
  const heading = titleKey ? t(titleKey) : title;

  // Visitante (ou sessão carregando): a barra pública já tem idioma, tema e
  // login. Mostrar só o título evita o cabeçalho duplicado.
  if (loading || !isAuthenticated) {
    if (!heading) return null;
    return (
      <div className="border-b border-[var(--ep-border)] px-4 py-4 lg:px-8">
        <h1 className="min-w-0 truncate font-display text-lg font-bold text-ecopet-dark dark:text-white lg:text-xl">
          {heading}
        </h1>
      </div>
    );
  }

  return (
    <header className="sticky top-0 z-40 flex h-16 items-center gap-2 border-b sm:gap-4 border-[var(--ep-border)] bg-[var(--header)]/90 px-4 backdrop-blur-md lg:px-8">
      {heading && (
        <h1 className="min-w-0 truncate font-display text-lg font-bold text-ecopet-dark dark:text-white lg:text-xl">
          {heading}
        </h1>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-1">
        <div className="relative hidden max-w-xs md:block">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ecopet-gray" strokeWidth={2} aria-hidden />
          <Input placeholder={t("common.search")} className="w-48 pl-10 lg:w-56" aria-label={t("common.search")} />
        </div>
        <NotificationBell variant="header" />
        <LanguageSelector compact className="shrink-0" />
        <ThemeToggle />
        {!loading && isAuthenticated && <LogoutButton variant="header" />}
      </div>
    </header>
  );
}

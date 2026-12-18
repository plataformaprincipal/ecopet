"use client";

import { useTranslation } from "@/providers/i18n-provider";
import type { TranslationKey } from "@/lib/i18n/types";

/** Texto traduzido para uso dentro de Server Components. */
export function T({ k, vars }: { k: TranslationKey; vars?: Record<string, string> }) {
  const { t } = useTranslation();
  return <>{t(k, vars)}</>;
}

"use client";

import { Loader2, Mic, Square } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/providers/i18n-provider";
import { useVoiceRecorder } from "@/hooks/use-voice-recorder";

/** Botão de microfone: fala → texto, integrado a qualquer campo de IA. */
export function VoiceMicButton({
  onText,
  module,
  disabled,
  className,
  size = "md",
}: {
  onText: (text: string) => void;
  module?: string;
  disabled?: boolean;
  className?: string;
  size?: "sm" | "md";
}) {
  const { t, locale } = useTranslation();
  const { state, error, toggle } = useVoiceRecorder({ onText, locale, module });
  const recording = state === "recording";
  const busy = state === "transcribing";
  const label = recording ? t("voice.mic.stop") : busy ? t("voice.mic.transcribing") : t("voice.mic.start");
  const dim = size === "sm" ? "h-8 w-8" : "h-10 w-10";

  return (
    <span className="relative inline-flex flex-col items-center">
      <button
        type="button"
        onClick={toggle}
        disabled={disabled || busy}
        aria-label={label}
        aria-pressed={recording}
        title={label}
        className={cn(
          "flex shrink-0 items-center justify-center rounded-2xl transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-50",
          dim,
          recording
            ? "animate-pulse bg-red-500 text-white shadow-md shadow-red-500/30"
            : "text-[var(--ep-fg-subtle)] hover:bg-[var(--ep-bg-muted)] hover:text-ecopet-green",
          className
        )}
      >
        {busy ? (
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
        ) : recording ? (
          <Square className="h-4 w-4 fill-current" aria-hidden />
        ) : (
          <Mic className="h-5 w-5" aria-hidden />
        )}
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {recording ? t("voice.mic.recording") : ""}
      </span>
      {error ? (
        <span role="alert" className="absolute bottom-full mb-1 w-48 rounded-lg bg-[var(--ep-fg)] px-2 py-1 text-center text-[11px] text-[var(--ep-bg)] shadow">
          {t(`voice.error.${error}` as never)}
        </span>
      ) : null}
    </span>
  );
}

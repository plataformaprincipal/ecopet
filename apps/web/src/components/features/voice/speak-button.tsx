"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/providers/i18n-provider";

const SPEECH_LANG: Record<string, string> = { "pt-BR": "pt-BR", en: "en-US", es: "es-ES" };

/** Ouvir a resposta da IA em áudio (servidor; reserva: voz do navegador). */
export function SpeakButton({
  text,
  module,
  autoPlay,
  className,
}: {
  text: string;
  module?: string;
  autoPlay?: boolean;
  className?: string;
}) {
  const { t, locale } = useTranslation();
  const [state, setState] = useState<"idle" | "loading" | "playing">("idle");
  const audio = useRef<HTMLAudioElement | null>(null);
  const url = useRef<string | null>(null);
  const started = useRef(false);

  function stop() {
    audio.current?.pause();
    if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    setState("idle");
  }

  function browserSpeak() {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      setState("idle");
      return;
    }
    const u = new SpeechSynthesisUtterance(text.slice(0, 1500));
    u.lang = SPEECH_LANG[locale] ?? "pt-BR";
    u.onend = () => setState("idle");
    u.onerror = () => setState("idle");
    window.speechSynthesis.speak(u);
    setState("playing");
  }

  async function play() {
    if (state === "playing") return stop();
    setState("loading");
    try {
      if (!url.current) {
        const res = await fetch("/api/ai/voice/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, locale, module }),
        });
        if (!res.ok) throw new Error("tts");
        url.current = URL.createObjectURL(await res.blob());
      }
      const a = new Audio(url.current);
      audio.current = a;
      a.onended = () => setState("idle");
      a.onerror = () => setState("idle");
      await a.play();
      setState("playing");
    } catch {
      browserSpeak();
    }
  }

  useEffect(() => {
    if (autoPlay && !started.current && text) {
      started.current = true;
      void play();
    }
    return () => {
      audio.current?.pause();
      if (url.current) URL.revokeObjectURL(url.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const label = state === "playing" ? t("voice.speak.stop") : t("voice.speak.play");
  return (
    <button
      type="button"
      onClick={() => void play()}
      aria-label={label}
      title={label}
      disabled={!text || state === "loading"}
      className={cn(
        "inline-flex items-center gap-1 rounded p-1 text-xs text-[var(--ep-fg-muted)] transition hover:bg-[var(--ep-bg-muted)] hover:text-ecopet-green disabled:opacity-50",
        className
      )}
    >
      {state === "loading" ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
      ) : state === "playing" ? (
        <VolumeX className="h-3.5 w-3.5" aria-hidden />
      ) : (
        <Volume2 className="h-3.5 w-3.5" aria-hidden />
      )}
      {label}
    </button>
  );
}

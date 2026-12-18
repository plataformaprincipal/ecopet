"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type VoiceRecorderState = "idle" | "recording" | "transcribing";
export type VoiceRecorderError = "denied" | "unsupported" | "failed" | "disabled" | "empty" | null;

const MAX_RECORDING_MS = 120_000;

function pickMime(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  for (const m of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    if (MediaRecorder.isTypeSupported?.(m)) return m;
  }
  return undefined;
}

/**
 * Grava a voz do usuário e transcreve no servidor (/api/ai/voice/transcribe).
 * O áudio não fica salvo: só o texto volta para a tela.
 */
export function useVoiceRecorder(opts: { onText: (text: string) => void; locale?: string; module?: string }) {
  const [state, setState] = useState<VoiceRecorderState>("idle");
  const [error, setError] = useState<VoiceRecorderError>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onTextRef = useRef(opts.onText);
  onTextRef.current = opts.onText;

  const supported =
    typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);

  const cleanup = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    recorder.current?.stream.getTracks().forEach((t) => t.stop());
    recorder.current = null;
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const upload = useCallback(
    async (blob: Blob) => {
      setState("transcribing");
      try {
        const form = new FormData();
        form.append("audio", blob, "voice");
        if (opts.locale) form.append("locale", opts.locale);
        if (opts.module) form.append("module", opts.module);
        const res = await fetch("/api/ai/voice/transcribe", { method: "POST", body: form });
        const json = (await res.json().catch(() => null)) as { success?: boolean; data?: { text?: string }; error?: { code?: string } } | null;
        if (!res.ok || !json?.success) {
          setError(json?.error?.code === "VOICE_DISABLED" ? "disabled" : "failed");
          return;
        }
        const text = json.data?.text?.trim() ?? "";
        if (!text) setError("empty");
        else onTextRef.current(text);
      } catch {
        setError("failed");
      } finally {
        setState("idle");
      }
    },
    [opts.locale, opts.module]
  );

  const stop = useCallback(() => {
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
  }, []);

  const start = useCallback(async () => {
    setError(null);
    if (!supported) {
      setError("unsupported");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("denied");
      return;
    }
    const mimeType = pickMime();
    const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    chunks.current = [];
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.current.push(e.data);
    };
    rec.onstop = () => {
      const type = (rec.mimeType || mimeType || "audio/webm").split(";")[0];
      const blob = new Blob(chunks.current, { type });
      cleanup();
      if (blob.size < 1200) {
        setState("idle");
        setError("empty");
        return;
      }
      void upload(blob);
    };
    recorder.current = rec;
    rec.start();
    setState("recording");
    timer.current = setTimeout(() => stop(), MAX_RECORDING_MS);
  }, [supported, cleanup, upload, stop]);

  const toggle = useCallback(() => {
    if (state === "recording") stop();
    else if (state === "idle") void start();
  }, [state, start, stop]);

  return { state, error, supported, start, stop, toggle };
}

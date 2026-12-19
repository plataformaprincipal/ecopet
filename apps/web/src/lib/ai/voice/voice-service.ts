import "server-only";
import { toFile } from "openai";
import { prisma } from "@/lib/prisma";
import { getOpenAIClient } from "@/lib/ai/openai-client";
import type { AiLocale } from "@/lib/ai/ai-config";

/**
 * Voz para os módulos de IA: transcrição (fala → texto) e síntese (texto → fala).
 * Modelos configuráveis por env; reserva automática para os modelos clássicos.
 */

export const VOICE_LIMITS = {
  maxAudioBytes: 10 * 1024 * 1024,
  maxSpeakChars: 1500,
  allowedMime: ["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav", "audio/x-wav", "audio/aac", "audio/m4a", "audio/x-m4a"],
} as const;

const TRANSCRIBE_MODEL = () => process.env.OPENAI_TRANSCRIBE_MODEL?.trim() || "gpt-4o-mini-transcribe";
const TTS_MODEL = () => process.env.OPENAI_TTS_MODEL?.trim() || "gpt-4o-mini-tts";
const TTS_VOICE = () => process.env.OPENAI_TTS_VOICE?.trim() || "coral";

const LANG_CODE: Record<AiLocale, string> = { "pt-BR": "pt", "en-US": "en", "es-ES": "es" };

/** Custos aproximados (USD) para o controle de orçamento. */
const TRANSCRIBE_USD_PER_MB = 0.003;
const TTS_USD_PER_1K_CHARS = 0.012;

function extFor(mime: string) {
  if (mime.includes("webm")) return "webm";
  if (mime.includes("ogg")) return "ogg";
  if (mime.includes("mp4") || mime.includes("m4a") || mime.includes("aac")) return "m4a";
  if (mime.includes("wav")) return "wav";
  return "mp3";
}

export function isAllowedAudioMime(mime: string) {
  const base = mime.split(";")[0].trim().toLowerCase();
  return (VOICE_LIMITS.allowedMime as readonly string[]).includes(base);
}

async function recordVoiceUsage(userId: string, role: string, model: string, cost: number, ok: boolean, module: string) {
  await prisma.aIUsage
    .create({ data: { userId, role, module, model, estimatedCost: cost, success: ok } })
    .catch(() => undefined);
}

export async function transcribeAudio(input: {
  userId: string;
  role: string;
  audio: ArrayBuffer;
  mime: string;
  locale: AiLocale;
  module?: string;
}): Promise<{ text: string; model: string }> {
  const client = getOpenAIClient();
  const base = input.mime.split(";")[0].trim().toLowerCase();
  const file = await toFile(Buffer.from(input.audio), `voice.${extFor(base)}`, { type: base });
  const cost = (input.audio.byteLength / (1024 * 1024)) * TRANSCRIBE_USD_PER_MB;
  const models = [TRANSCRIBE_MODEL(), "whisper-1"].filter((m, i, a) => a.indexOf(m) === i);
  let lastErr: unknown;
  for (const model of models) {
    try {
      const res = await client.audio.transcriptions.create({ file, model, language: LANG_CODE[input.locale] });
      const text = (res.text ?? "").trim();
      await recordVoiceUsage(input.userId, input.role, model, cost, true, input.module ?? "voice");
      return { text, model };
    } catch (e) {
      lastErr = e;
    }
  }
  await recordVoiceUsage(input.userId, input.role, models[0], 0, false, input.module ?? "voice");
  throw lastErr;
}

export async function synthesizeSpeech(input: {
  userId: string;
  role: string;
  text: string;
  locale: AiLocale;
  module?: string;
}): Promise<{ audio: ArrayBuffer; model: string }> {
  const client = getOpenAIClient();
  const text = input.text.slice(0, VOICE_LIMITS.maxSpeakChars);
  const cost = (text.length / 1000) * TTS_USD_PER_1K_CHARS;
  const models = [TTS_MODEL(), "tts-1"].filter((m, i, a) => a.indexOf(m) === i);
  let lastErr: unknown;
  for (const model of models) {
    try {
      const res = await client.audio.speech.create({
        model,
        voice: (model === "tts-1" ? "alloy" : TTS_VOICE()) as never,
        input: text,
        response_format: "mp3",
      });
      const audio = await res.arrayBuffer();
      await recordVoiceUsage(input.userId, input.role, model, cost, true, input.module ?? "voice");
      return { audio, model };
    } catch (e) {
      lastErr = e;
    }
  }
  await recordVoiceUsage(input.userId, input.role, models[0], 0, false, input.module ?? "voice");
  throw lastErr;
}

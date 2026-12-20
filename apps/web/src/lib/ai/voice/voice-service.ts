import "server-only";
import { toFile } from "openai";
import { prisma } from "@/lib/prisma";
import { getOpenAIClient } from "@/lib/ai/openai-client";
import { AI_CONFIG, type AiLocale } from "@/lib/ai/ai-config";
import { speakWithRealtime } from "@/lib/ai/voice/realtime-speech";
import { transcribeLanguage } from "@/lib/ai/voice/transcribe-language";

/**
 * Voz para os módulos de IA: transcrição (fala → texto) e síntese (texto → fala).
 * Modelos configuráveis por env; reserva automática para o modelo anterior.
 */

export const VOICE_LIMITS = {
  maxAudioBytes: 10 * 1024 * 1024,
  maxSpeakChars: 1500,
  allowedMime: ["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav", "audio/x-wav", "audio/aac", "audio/m4a", "audio/x-m4a"],
} as const;

const TRANSCRIBE_MODEL = () => process.env.OPENAI_TRANSCRIBE_MODEL?.trim() || "gpt-transcribe";
const TTS_MODEL = () => process.env.OPENAI_TTS_MODEL?.trim() || "gpt-realtime-2.1-mini";
const TTS_VOICE = () => process.env.OPENAI_TTS_VOICE?.trim() || "coral";

const LANG_CODE: Record<AiLocale, string> = { "pt-BR": "pt", "en-US": "en", "es-ES": "es" };
const LANG_NAME: Record<AiLocale, string> = { "pt-BR": "Brazilian Portuguese", "en-US": "English", "es-ES": "Spanish" };

/** Custos aproximados (USD) para o controle de orçamento. */
/** US$ 0,0045 por minuto; gravação do navegador tem cerca de 0,24 MB por minuto. */
const TRANSCRIBE_USD_PER_MB = 0.019;
const TTS_USD_PER_1K_CHARS = 0.012;
/** US$ 20 por 1M de tokens de áudio, cerca de 20 tokens por segundo. */
const REALTIME_USD_PER_SECOND = 0.0004;

function warnVoice(action: string, model: string, e: unknown) {
  console.warn(JSON.stringify({ scope: "AI_VOICE", action, model, error: (e instanceof Error ? e.message : String(e)).slice(0, 200) }));
}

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
  // gpt-4o-mini-transcribe é só reserva até ser desligado, em 26/02/2027.
  const models = [TRANSCRIBE_MODEL(), "gpt-4o-mini-transcribe"].filter((m, i, a) => a.indexOf(m) === i);
  let lastErr: unknown;
  for (const model of models) {
    try {
      const res = await client.audio.transcriptions.create({ file, model, ...transcribeLanguage(model, LANG_CODE[input.locale]) } as never) as unknown as { text?: string };
      const text = (res.text ?? "").trim();
      await recordVoiceUsage(input.userId, input.role, model, cost, true, input.module ?? "voice");
      return { text, model };
    } catch (e) {
      lastErr = e;
      warnVoice("transcribe", model, e);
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
}): Promise<{ audio: Buffer; mimeType: string; model: string }> {
  const text = input.text.slice(0, VOICE_LIMITS.maxSpeakChars);
  const main = TTS_MODEL();
  // gpt-4o-mini-tts é só reserva até 06/01/2027. Depois, quem cobre uma falha é a voz do navegador.
  const models = [main, "gpt-4o-mini-tts"].filter((m, i, a) => a.indexOf(m) === i);
  let lastErr: unknown;
  for (const model of models) {
    try {
      let audio: Buffer;
      let mimeType = "audio/mpeg";
      let cost = (text.length / 1000) * TTS_USD_PER_1K_CHARS;
      if (model.startsWith("gpt-realtime")) {
        const out = await speakWithRealtime({
          apiKey: AI_CONFIG.apiKey ?? "",
          model,
          voice: TTS_VOICE(),
          text,
          language: LANG_NAME[input.locale],
        });
        ({ audio, mimeType } = out);
        cost = out.seconds * REALTIME_USD_PER_SECOND;
      } else {
        const res = await getOpenAIClient().audio.speech.create({ model, voice: TTS_VOICE() as never, input: text, response_format: "mp3" }, { timeout: 15_000, maxRetries: 0 });
        audio = Buffer.from(await res.arrayBuffer());
      }
      await recordVoiceUsage(input.userId, input.role, model, cost, true, input.module ?? "voice");
      return { audio, mimeType, model };
    } catch (e) {
      lastErr = e;
      warnVoice("speak", model, e);
    }
  }
  await recordVoiceUsage(input.userId, input.role, main, 0, false, input.module ?? "voice");
  throw lastErr;
}

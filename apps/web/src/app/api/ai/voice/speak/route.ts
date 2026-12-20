import { z } from "zod";
import { apiFailure } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth/guards";
import { normalizeLocale } from "@/lib/ai/ai-config";
import { enforceAiLimits } from "@/lib/ai/ai-rate-limit";
import { AiRuntimeError } from "@/lib/ai/ai-errors";
import { checkAuthRateLimit } from "@/lib/rate-limit";
import { getAgentSettings } from "@/lib/agent/settings";
import { synthesizeSpeech, VOICE_LIMITS } from "@/lib/ai/voice/voice-service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const schema = z.object({
  text: z.string().min(1).max(VOICE_LIMITS.maxSpeakChars * 4),
  locale: z.string().max(16).optional(),
  module: z.string().max(40).optional(),
});

/** Texto → fala para ouvir as respostas da IA. */
export async function POST(request: Request) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const settings = await getAgentSettings();
  if (!settings.voiceEnabled) return apiFailure("VOICE_DISABLED", "Voz desligada pela administração.", 503);
  if (!checkAuthRateLimit(`ai:voice:tts:${user.id}`, 20, 60_000)) {
    return apiFailure("RATE_LIMIT", "Muitos pedidos de áudio. Aguarde um momento.", 429);
  }

  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return apiFailure("VALIDATION", "Texto inválido.", 400);

  // Lê o texto sem marcações de Markdown
  const text = parsed.data.text.replace(/[*_#`>|]/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim();
  try {
    await enforceAiLimits(user.id);
    const out = await synthesizeSpeech({
      userId: user.id,
      role: user.role,
      text,
      locale: normalizeLocale(parsed.data.locale),
      module: parsed.data.module ?? "voice",
    });
    // Em partes: a Vercel recusa respostas inteiras acima de 4,5 MB, e WAV longo passa disso.
    let at = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(c) {
        if (at >= out.audio.length) return c.close();
        c.enqueue(new Uint8Array(out.audio.subarray(at, (at += 262_144))));
      },
    });
    return new Response(body, {
      headers: { "Content-Type": out.mimeType, "Cache-Control": "no-store" },
    });
  } catch (e) {
    if (e instanceof AiRuntimeError) return apiFailure(e.code, e.message, e.status);
    return apiFailure("VOICE_ERROR", "Não foi possível gerar o áudio.", 502);
  }
}

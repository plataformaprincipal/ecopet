import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth/guards";
import { normalizeLocale } from "@/lib/ai/ai-config";
import { enforceAiLimits } from "@/lib/ai/ai-rate-limit";
import { AiRuntimeError } from "@/lib/ai/ai-errors";
import { checkAuthRateLimit } from "@/lib/rate-limit";
import { getAgentSettings } from "@/lib/agent/settings";
import { isAllowedAudioMime, transcribeAudio, VOICE_LIMITS } from "@/lib/ai/voice/voice-service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Fala → texto para os módulos de IA (chat, Dr. Ecco, EccoPet Agent). */
export async function POST(request: Request) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const settings = await getAgentSettings();
  if (!settings.voiceEnabled) return apiFailure("VOICE_DISABLED", "Voz desligada pela administração.", 503);
  if (!checkAuthRateLimit(`ai:voice:stt:${user.id}`, 20, 60_000)) {
    return apiFailure("RATE_LIMIT", "Muitas gravações seguidas. Aguarde um momento.", 429);
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("audio");
  if (!(file instanceof Blob)) return apiFailure("VALIDATION", "Áudio ausente.", 400);
  if (file.size === 0) return apiFailure("VALIDATION", "Áudio vazio.", 400);
  if (file.size > VOICE_LIMITS.maxAudioBytes) return apiFailure("AUDIO_TOO_LARGE", "Áudio longo demais (máx. 10 MB).", 413);
  if (!isAllowedAudioMime(file.type || "")) return apiFailure("AUDIO_TYPE", "Formato de áudio não suportado.", 415);

  try {
    await enforceAiLimits(user.id);
    const out = await transcribeAudio({
      userId: user.id,
      role: user.role,
      audio: await file.arrayBuffer(),
      mime: file.type,
      locale: normalizeLocale(String(form?.get("locale") ?? "")),
      module: String(form?.get("module") ?? "voice").slice(0, 40),
    });
    return apiSuccess({ text: out.text });
  } catch (e) {
    if (e instanceof AiRuntimeError) return apiFailure(e.code, e.message, e.status);
    return apiFailure("VOICE_ERROR", "Não foi possível transcrever o áudio.", 502);
  }
}

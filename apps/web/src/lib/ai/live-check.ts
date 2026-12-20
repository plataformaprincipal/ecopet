import "server-only";
import { AI_COMMERCE_MODELS } from "@/lib/ai-commerce/models";
import { AI_COMMERCE_PRODUCTS } from "@/lib/ai-commerce/catalog";
import { runStructuredCapability } from "@/lib/ai-commerce/openai-gateway";
import { moderateContent } from "@/lib/ai/ai-moderation";
import { createEmbedding } from "@/lib/ai/ai-embeddings";
import { bootstrapOpenAIProvider } from "@/lib/ai/bootstrap-openai";
import { enterpriseGenerate } from "@/lib/ai/enterprise/openai-gateway";
import { getOpenAIClient } from "@/lib/ai/openai-client";
import { runPublicGuestChat } from "@/lib/ai/public-guest-chat";
import { detectMessageLocale } from "@/lib/ai/reply-locale";
import { readsFaithfully } from "@/lib/ai/voice/realtime-speech";
import { synthesizeSpeech, transcribeAudio } from "@/lib/ai/voice/voice-service";
import { selfTestOffer } from "@/lib/offers/selftest";

/**
 * Verificação da IA com a OpenAI de verdade: cada item faz uma chamada real e confere o resultado.
 * Um modelo reserva que assume no lugar do principal conta como falha, para o desligamento de um
 * modelo aparecer aqui antes de aparecer para o cliente.
 */
export type LiveCheck = { id: string; ok: boolean; detail: string; ms: number };

const WHO = { userId: "live-check", role: "ADMIN" };

async function guestChat(message: string, locale: string, expected: string): Promise<string> {
  bootstrapOpenAIProvider();
  const r = await runPublicGuestChat({ message, locale });
  if (!r.available) throw new Error(`indisponível: ${r._diag?.fallbackReason ?? "?"} ${r._diag?.providerMessage ?? ""}`);
  const got = detectMessageLocale(r.reply);
  if (got !== expected) throw new Error(`respondeu em ${got}, esperado ${expected}: ${r.reply.slice(0, 120)}`);
  return `${got}: ${r.reply.slice(0, 160)}`;
}

const CHECKS: Record<string, () => Promise<string>> = {
  "chat-pt": () => guestChat("Quais serviços a EccoPet oferece para quem tem cachorro?", "en", "pt-BR"),
  "chat-en": () => guestChat("What services do you have for dog owners?", "pt-BR", "en-US"),
  "chat-es": () => guestChat("¿Qué servicios tienen para mi perro?", "pt-BR", "es-ES"),
  tools: async () => {
    const r = await enterpriseGenerate({
      purpose: "tools",
      messages: [{ role: "user", content: "Busque ração para gato adulto no marketplace usando a ferramenta." }],
      tools: [
        {
          type: "function",
          function: {
            name: "search_products",
            description: "Busca produtos no marketplace",
            parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
          },
        },
      ],
    });
    const call = r.toolCalls?.[0];
    if (call?.name !== "search_products" || !call.arguments.query) throw new Error("o modelo não chamou a ferramenta");
    return `${r.model} (${r.api}): search_products(${JSON.stringify(call.arguments)})`;
  },
  voice: async () => {
    const text = "Olá! O Thor precisa tomar a vacina na próxima terça-feira. Qual horário você prefere?";
    const said = await synthesizeSpeech({ ...WHO, text, locale: "pt-BR" });
    const heard = await transcribeAudio({ ...WHO, audio: new Uint8Array(said.audio).buffer, mime: said.mimeType, locale: "pt-BR" });
    const detail = `fala ${said.model} (${said.mimeType}, ${Math.round(said.audio.length / 1024)} KB), escuta ${heard.model}: "${heard.text}"`;
    if (!readsFaithfully(text, heard.text)) throw new Error(`a fala não confere com o texto; ${detail}`);
    if (said.model === "gpt-4o-mini-tts" || heard.model === "gpt-4o-mini-transcribe") throw new Error(`modelo reserva em uso; ${detail}`);
    return detail;
  },
  image: async () => {
    const r = await getOpenAIClient().images.generate({ model: AI_COMMERCE_MODELS.image, prompt: "A happy caramel dog in a sunny park, flat illustration", n: 1, size: "1024x1024", quality: "low" } as never, { timeout: 120_000 });
    const bytes = Buffer.from(r.data?.[0]?.b64_json ?? "", "base64").length;
    if (bytes < 5000) throw new Error("imagem vazia");
    return `${AI_COMMERCE_MODELS.image}: ${Math.round(bytes / 1024)} KB`;
  },
  moderation: async () => {
    const good = await moderateContent("Meu cachorro gosta de passear no parque.");
    if (good.decision !== "ALLOW") throw new Error(`mensagem comum recebeu ${good.decision}`);
    return "mensagem comum liberada";
  },
  embeddings: async () => {
    const r = (await createEmbedding({ text: "vacina do cachorro" })) as unknown;
    const dims = JSON.stringify(r).split(",").length;
    if (dims < 200) throw new Error("vetor vazio");
    return `vetor com cerca de ${dims} posições`;
  },
};

const TOOL_INPUT = {
  species: "DOG",
  breed: "SRD",
  ageYears: 5,
  weightKg: 12,
  sex: "MALE",
  neutered: true,
  chiefComplaint: "Coceira leve nas patas há três dias, sem feridas. Come e bebe normalmente.",
  description: "Cão de 5 anos, 12 kg, ração seca de 3600 kcal/kg, 180 g por dia, dois passeios de 20 minutos. Vacina V10 em 10/03/2026. Sem medicamentos.",
  goals: "Entender o que observar e quando procurar o veterinário.",
};

/** Executa de verdade uma das ferramentas da EccoPet AI, sem compra e sem gravar nada. */
async function aiTool(sku: string): Promise<string> {
  const def = AI_COMMERCE_PRODUCTS.find((p) => p.sku === sku || p.slug === sku);
  if (!def) throw new Error("ferramenta desconhecida");
  const r = await runStructuredCapability({
    capabilityId: def.capabilityId,
    promptVersion: def.promptVersion,
    userPayload: TOOL_INPUT,
    context: { userId: WHO.userId } as never,
    locale: "pt-BR",
  });
  const text = JSON.stringify(r.output);
  if (text.length < 200) throw new Error("resposta curta demais");
  return `${r.model}, ${text.length} caracteres, US$ ${r.estimatedCostUsd.toFixed(4)}: ${text.slice(0, 140)}`;
}

export const DAILY_LIVE_CHECKS = Object.keys(CHECKS);

export async function runLiveCheck(id: string): Promise<LiveCheck> {
  const started = Date.now();
  const done = (ok: boolean, detail: string) => ({ id, ok, detail: detail.slice(0, 500), ms: Date.now() - started });
  try {
    if (id.startsWith("offer:")) {
      const r = await selfTestOffer(id.slice(6), WHO.userId);
      return done(r.ok, r.detail);
    }
    if (id.startsWith("tool:")) return done(true, await aiTool(id.slice(5)));
    const fn = CHECKS[id];
    return fn ? done(true, await fn()) : done(false, "verificação desconhecida");
  } catch (e) {
    return done(false, e instanceof Error ? e.message : "erro");
  }
}

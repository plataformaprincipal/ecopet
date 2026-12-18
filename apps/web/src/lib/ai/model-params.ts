/**
 * Ajusta o corpo das requisições à OpenAI conforme o modelo.
 *
 * Modelos de raciocínio (gpt-5*, gpt-6*, o1/o3/o4*) recusam `max_tokens` e
 * `temperature`/`top_p` no Chat Completions e só fazem function calling com
 * `reasoning_effort: "none"`. O código legado envia esses parâmetros em vários
 * pontos; em vez de mexer em cada chamada, o cliente único aplica esta
 * adaptação antes de enviar (ver openai-client.ts).
 *
 * Esforço padrão: "none" (respostas curtas, baixa latência e custo previsível,
 * equivalente ao comportamento do gpt-4o-mini). Pode ser trocado por
 * OPENAI_REASONING_EFFORT (none|low|medium|high).
 */

const REASONING_MODEL = /^(gpt-5|gpt-6|o1|o3|o4)/i;
const SAMPLING_KEYS = ["temperature", "top_p", "presence_penalty", "frequency_penalty", "logprobs", "top_logprobs"] as const;
const EFFORTS = new Set(["none", "minimal", "low", "medium", "high", "xhigh", "max"]);

export function isReasoningModel(model: unknown): boolean {
  return typeof model === "string" && REASONING_MODEL.test(model.trim());
}

export function defaultReasoningEffort(): string {
  const raw = (process.env.OPENAI_REASONING_EFFORT ?? "").trim().toLowerCase();
  return EFFORTS.has(raw) ? raw : "none";
}

type Body = Record<string, unknown>;

/** Retorna um novo corpo adaptado; corpos de modelos clássicos voltam iguais. */
export function adaptOpenAIRequestBody(path: string, body: Body, effort = defaultReasoningEffort()): Body {
  if (!body || typeof body !== "object" || !isReasoningModel(body.model)) return body;
  const out: Body = { ...body };

  if (path.includes("/chat/completions")) {
    if (out.max_tokens != null && out.max_completion_tokens == null) {
      out.max_completion_tokens = out.max_tokens;
    }
    delete out.max_tokens;
    if (out.reasoning_effort == null) out.reasoning_effort = effort;
    for (const k of SAMPLING_KEYS) delete out[k];
    return out;
  }

  if (path.includes("/responses")) {
    const reasoning = (out.reasoning && typeof out.reasoning === "object" ? out.reasoning : {}) as Body;
    if (reasoning.effort == null) out.reasoning = { ...reasoning, effort };
    for (const k of SAMPLING_KEYS) delete out[k];
    return out;
  }

  return body;
}

/** fetch para o SDK da OpenAI que aplica adaptOpenAIRequestBody em corpos JSON. */
export function createModelAwareFetch(baseFetch: typeof fetch = fetch): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (init && typeof init.body === "string" && (url.includes("/chat/completions") || url.includes("/responses"))) {
      try {
        const parsed = JSON.parse(init.body) as Body;
        const adapted = adaptOpenAIRequestBody(new URL(url).pathname, parsed);
        if (adapted !== parsed) init = { ...init, body: JSON.stringify(adapted) };
      } catch {
        // corpo não-JSON: envia como está
      }
    }
    return baseFetch(input, init);
  }) as typeof fetch;
}

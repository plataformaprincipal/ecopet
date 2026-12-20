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

/**
 * O SDK já calculou `content-length` para o corpo original. Se o corpo muda, o Node recusa
 * o envio ("Request body length does not match"), que o SDK mostra só como "Connection error.".
 */
function withBody(init: RequestInit, body: Body): RequestInit {
  const headers = new Headers(init.headers);
  headers.delete("content-length");
  return { ...init, headers, body: JSON.stringify(body) };
}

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

export function fallbackModel(): string {
  return (process.env.OPENAI_FALLBACK_MODEL ?? "").trim() || "gpt-4o-mini";
}

/**
 * fetch para o SDK da OpenAI que aplica adaptOpenAIRequestBody em corpos JSON.
 * Rede de segurança: se um modelo de raciocínio recusar a requisição (400/404),
 * repete uma vez com OPENAI_FALLBACK_MODEL (padrão gpt-4o-mini) e o corpo original,
 * para a IA do site não parar por causa de uma troca de modelo.
 */
export function createModelAwareFetch(baseFetch: typeof fetch = fetch): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    // Upload de arquivo: o SDK envia o corpo como stream, e o fetch do Node recusa
    // sem `duplex: "half"` (o SDK mostra só "Connection error.").
    if (init?.body && typeof init.body === "object" && Symbol.asyncIterator in init.body && !("duplex" in init)) {
      init = { ...init, duplex: "half" } as RequestInit;
    }
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!init || typeof init.body !== "string" || !(url.includes("/chat/completions") || url.includes("/responses"))) {
      return baseFetch(input, init);
    }
    let parsed: Body;
    try {
      parsed = JSON.parse(init.body) as Body;
    } catch {
      return baseFetch(input, init);
    }
    const adapted = adaptOpenAIRequestBody(new URL(url).pathname, parsed);
    if (adapted === parsed) return baseFetch(input, init);

    const res = await baseFetch(input, withBody(init, adapted));
    const fallback = fallbackModel();
    if ((res.status === 400 || res.status === 404) && !isReasoningModel(fallback) && fallback !== parsed.model) {
      const detail = await res.clone().text().catch(() => "");
      console.warn(
        JSON.stringify({
          scope: "AI_MODEL_FALLBACK",
          model: parsed.model,
          fallback,
          status: res.status,
          detail: detail.slice(0, 300),
        })
      );
      return baseFetch(input, withBody(init, { ...parsed, model: fallback }));
    }
    return res;
  }) as typeof fetch;
}

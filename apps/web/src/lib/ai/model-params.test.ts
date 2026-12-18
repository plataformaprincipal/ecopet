import test from "node:test";
import assert from "node:assert/strict";
import { adaptOpenAIRequestBody, createModelAwareFetch, isReasoningModel } from "./model-params";

test("detecta modelos de raciocínio", () => {
  assert.equal(isReasoningModel("gpt-6-luna"), true);
  assert.equal(isReasoningModel("gpt-5.4-mini"), true);
  assert.equal(isReasoningModel("o4-mini"), true);
  assert.equal(isReasoningModel("gpt-4o-mini"), false);
  assert.equal(isReasoningModel(undefined), false);
});

test("modelos clássicos não mudam", () => {
  const body = { model: "gpt-4o-mini", max_tokens: 100, temperature: 0.3 };
  assert.equal(adaptOpenAIRequestBody("/v1/chat/completions", body), body);
});

test("chat completions: max_tokens vira max_completion_tokens e sampling sai", () => {
  const out = adaptOpenAIRequestBody(
    "/v1/chat/completions",
    { model: "gpt-6-luna", max_tokens: 500, temperature: 0.4, top_p: 1, messages: [] },
    "none"
  );
  assert.equal(out.max_completion_tokens, 500);
  assert.equal("max_tokens" in out, false);
  assert.equal("temperature" in out, false);
  assert.equal("top_p" in out, false);
  assert.equal(out.reasoning_effort, "none");
  assert.deepEqual(out.messages, []);
});

test("chat completions: respeita reasoning_effort explícito", () => {
  const out = adaptOpenAIRequestBody("/v1/chat/completions", { model: "gpt-6-luna", reasoning_effort: "low" }, "none");
  assert.equal(out.reasoning_effort, "low");
});

test("responses: define reasoning.effort e remove temperature", () => {
  const out = adaptOpenAIRequestBody(
    "/v1/responses",
    { model: "gpt-6-luna", temperature: 0.2, max_output_tokens: 300 },
    "none"
  );
  assert.deepEqual(out.reasoning, { effort: "none" });
  assert.equal("temperature" in out, false);
  assert.equal(out.max_output_tokens, 300);
});

test("fetch adaptado reescreve o corpo enviado", async () => {
  let sent: string | undefined;
  const f = createModelAwareFetch((async (_i: unknown, init?: RequestInit) => {
    sent = init?.body as string;
    return new Response("{}");
  }) as typeof fetch);
  await f("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    body: JSON.stringify({ model: "gpt-6-luna", max_tokens: 10, temperature: 1 }),
  });
  const parsed = JSON.parse(sent!);
  assert.equal(parsed.max_completion_tokens, 10);
  assert.equal(parsed.temperature, undefined);
});

test("fetch adaptado cai para o modelo reserva quando o modelo novo recusa", async () => {
  const bodies: Record<string, unknown>[] = [];
  const f = createModelAwareFetch((async (_i: unknown, init?: RequestInit) => {
    const b = JSON.parse(init?.body as string);
    bodies.push(b);
    return new Response("{}", { status: b.model === "gpt-6-luna" ? 400 : 200 });
  }) as typeof fetch);
  const res = await f("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    body: JSON.stringify({ model: "gpt-6-luna", max_tokens: 10, temperature: 0.5 }),
  });
  assert.equal(res.status, 200);
  assert.equal(bodies.length, 2);
  assert.equal(bodies[1].model, "gpt-4o-mini");
  assert.equal(bodies[1].max_tokens, 10);
  assert.equal(bodies[1].temperature, 0.5);
});

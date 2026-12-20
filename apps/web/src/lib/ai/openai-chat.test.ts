import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import OpenAI from "openai";
import { createModelAwareFetch } from "./model-params";

// Servidor HTTP de verdade: um fetch simulado não confere content-length e esconderia a falha.
let server: http.Server;
let client: OpenAI;
let refuseReasoning = false;
const bodies: Record<string, unknown>[] = [];

before(async () => {
  server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const body = JSON.parse(raw) as Record<string, unknown>;
      bodies.push(body);
      res.setHeader("content-type", "application/json");
      if (refuseReasoning && String(body.model).startsWith("gpt-6")) {
        res.statusCode = 400;
        return res.end(JSON.stringify({ error: { message: "x" } }));
      }
      res.end(JSON.stringify({ id: "x", output: [], choices: [{ message: { role: "assistant", content: "ok" } }] }));
    });
  });
  await new Promise<void>((r) => server.listen(0, r));
  client = new OpenAI({
    apiKey: "k",
    baseURL: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`,
    maxRetries: 0,
    fetch: createModelAwareFetch(),
  });
});
after(() => server.close());

const chat = { model: "gpt-6-luna", max_tokens: 600, temperature: 0.4, messages: [{ role: "user" as const, content: "Olá, ração?" }] };

test("chat com modelo de raciocínio chega à OpenAI com o corpo adaptado", async () => {
  const r = await client.chat.completions.create(chat);
  assert.equal(r.choices[0]?.message.content, "ok");
  assert.equal(bodies.at(-1)?.max_completion_tokens, 600);
  assert.equal("temperature" in bodies.at(-1)!, false);
});

test("responses com modelo de raciocínio chega à OpenAI", async () => {
  await client.responses.create({ model: "gpt-6-luna", input: "Olá", temperature: 0.2 });
  assert.ok(bodies.at(-1)?.reasoning);
});

test("troca para o modelo reserva quando o principal é recusado", async () => {
  refuseReasoning = true;
  const before = process.env.OPENAI_FALLBACK_MODEL;
  process.env.OPENAI_FALLBACK_MODEL = "gpt-4o-mini";
  try {
    await client.chat.completions.create(chat);
    assert.equal(bodies.at(-1)?.model, "gpt-4o-mini");
  } finally {
    refuseReasoning = false;
    if (before === undefined) delete process.env.OPENAI_FALLBACK_MODEL;
    else process.env.OPENAI_FALLBACK_MODEL = before;
  }
});

test("ofertas pagas não dependem do gpt-4o-mini, desligado em 14/01/2027", async () => {
  const keys = ["AI_MODEL_DEFAULT", "AI_MODEL_COMPLEX", "AI_MODEL_VISION", "AI_MODEL_DOCUMENT", "OPENAI_MODEL"] as const;
  const saved = keys.map((k) => process.env[k]);
  keys.forEach((k) => delete process.env[k]);
  try {
    const { AI_COMMERCE_MODELS: m } = await import("../ai-commerce/models");
    for (const model of [m.default, m.complex, m.vision, m.document]) assert.equal(model, "gpt-6-luna");
  } finally {
    keys.forEach((k, i) => saved[i] !== undefined && (process.env[k] = saved[i]));
  }
});

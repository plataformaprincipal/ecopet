import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { WebSocketServer } from "ws";
import { readsFaithfully, speakWithRealtime } from "./realtime-speech";
import { transcribeLanguage } from "./transcribe-language";

const TEXT = "Seu cachorro pesa 10 kg e está bem. Como foi o passeio?";

async function withServer<T>(reply: { transcript?: string; status?: string; error?: string }, run: (url: string, seen: { auth?: string; url?: string; events: Array<Record<string, any>> }) => Promise<T>) {
  const seen: { auth?: string; url?: string; events: Array<Record<string, any>> } = { events: [] };
  const wss = new WebSocketServer({ port: 0 });
  await new Promise((r) => wss.once("listening", r));
  wss.on("connection", (ws, req) => {
    seen.auth = req.headers.authorization;
    seen.url = req.url;
    ws.on("message", (m) => {
      const e = JSON.parse(String(m));
      seen.events.push(e);
      if (e.type !== "response.create") return;
      const out = (o: unknown) => ws.send(JSON.stringify(o));
      if (reply.error) return out({ type: "error", error: { message: reply.error } });
      out({ type: "response.output_audio.delta", delta: Buffer.alloc(24_000).toString("base64") });
      out({ type: "response.output_audio.delta", delta: Buffer.alloc(24_000).toString("base64") });
      out({ type: "response.output_audio_transcript.done", transcript: reply.transcript });
      out({ type: "response.done", response: { status: reply.status ?? "completed" } });
    });
  });
  try {
    return await run(`ws://127.0.0.1:${(wss.address() as AddressInfo).port}/v1/realtime`, seen);
  } finally {
    wss.clients.forEach((c) => c.terminate());
    wss.close();
  }
}
const speak = (url: string) => speakWithRealtime({ apiKey: "k", model: "gpt-realtime-2.1-mini", voice: "coral", text: TEXT, language: "Brazilian Portuguese", url, timeoutMs: 5000 });

test("leitura em voz alta gera WAV completo e autentica no servidor", async () => {
  await withServer({ transcript: "Seu cachorro pesa dez quilos e está bem. Como foi o passeio?" }, async (url, seen) => {
    const out = await speak(url);
    assert.equal(out.audio.subarray(0, 4).toString(), "RIFF");
    assert.equal(out.audio.readUInt32LE(40), 48_000);
    assert.equal(out.seconds, 1);
    assert.equal(seen.auth, "Bearer k");
    assert.match(seen.url ?? "", /model=gpt-realtime-2\.1-mini/);
    assert.equal(seen.events[0]?.session.audio.output.voice, "coral");
    assert.equal(seen.events[1]?.item.content[0].text, TEXT);
  });
});

test("recusa quando o modelo responde em vez de ler, corta ou falha", async () => {
  await withServer({ transcript: "O passeio foi ótimo, obrigado por perguntar!" }, (url) => assert.rejects(speak(url), /UNFAITHFUL/));
  await withServer({ transcript: TEXT, status: "incomplete" }, (url) => assert.rejects(speak(url), /incomplete/));
  await withServer({ error: "model not found" }, (url) => assert.rejects(speak(url), /model not found/));
  assert.equal(readsFaithfully(TEXT, "Seu cachorro pesa"), false);
});

test("cada modelo de transcrição recebe o parâmetro de idioma que aceita", () => {
  assert.deepEqual(transcribeLanguage("gpt-transcribe", "pt"), { languages: ["pt"] });
  assert.deepEqual(transcribeLanguage("gpt-4o-mini-transcribe", "pt"), { language: "pt" });
});

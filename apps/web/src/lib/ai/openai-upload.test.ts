import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import OpenAI, { toFile } from "openai";
import { createModelAwareFetch } from "./model-params";

test("envio de arquivo chega inteiro à OpenAI pelo fetch do site", async () => {
  const seen: Array<{ url?: string; body: string }> = [];
  const server = http.createServer((req, res) => {
    const parts: Buffer[] = [];
    req.on("data", (d) => parts.push(d));
    req.on("end", () => {
      seen.push({ url: req.url, body: Buffer.concat(parts).toString("latin1") });
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ id: "file-1", text: "ok", data: [{ b64_json: "" }] }));
    });
  });
  await new Promise<void>((r) => server.listen(0, r));
  try {
    const client = new OpenAI({ apiKey: "x", baseURL: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`, fetch: createModelAwareFetch(), maxRetries: 0 });
    const up = await client.files.create({ file: await toFile(Buffer.from("%PDF-conteudo"), "laudo.pdf", { type: "application/pdf" }), purpose: "user_data" });
    assert.equal(up.id, "file-1");
    await client.images.edit({ model: "m", prompt: "p", image: await toFile(Buffer.from("FOTO"), "foto.png", { type: "image/png" }) } as never);
    await client.audio.transcriptions.create({ model: "m", file: await toFile(Buffer.from("AUDIO"), "voz.webm", { type: "audio/webm" }) });
    assert.match(seen[0]!.body, /laudo\.pdf[\s\S]*%PDF-conteudo/);
    assert.match(seen[1]!.body, /FOTO/);
    assert.match(seen[2]!.body, /AUDIO/);
  } finally {
    server.close();
  }
});

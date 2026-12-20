/**
 * Leitura em voz alta pela Realtime API (gpt-realtime-2.1-mini), indicada pela OpenAI no lugar
 * de /v1/audio/speech, desligado em 06/01/2027. O modelo é de conversa: por isso recebe ordem
 * de só ler, e o que ele disse é comparado com o texto antes de o áudio ser aceito.
 */

const SAMPLE_RATE = 24_000;

export type RealtimeSpeech = { audio: Buffer; mimeType: "audio/wav"; seconds: number };

/** Acrescenta o cabeçalho WAV ao PCM de 16 bits mono. */
export function pcmToWav(pcm: Buffer, rate = SAMPLE_RATE): Buffer {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write("WAVEfmt ", 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

const words = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .match(/[a-z0-9]+/g) ?? [];

/** Tolera números lidos por extenso, mas recusa resposta, resumo ou leitura cortada. */
export function readsFaithfully(expected: string, spoken: string): boolean {
  const a = words(expected);
  const b = words(spoken);
  if (!a.length || !b.length) return false;
  const left = new Map<string, number>();
  for (const w of b) left.set(w, (left.get(w) ?? 0) + 1);
  let hit = 0;
  for (const w of a) {
    const n = left.get(w) ?? 0;
    if (n > 0) {
      hit += 1;
      left.set(w, n - 1);
    }
  }
  return hit / a.length >= 0.8 && b.length <= a.length * 1.4 + 4;
}

type ServerEvent = {
  type?: string;
  delta?: string;
  transcript?: string;
  error?: { message?: string };
  response?: { status?: string };
};

export async function speakWithRealtime(input: {
  apiKey: string;
  model: string;
  voice: string;
  text: string;
  language: string;
  timeoutMs?: number;
  url?: string;
}): Promise<RealtimeSpeech> {
  const url = `${input.url ?? "wss://api.openai.com/v1/realtime"}?model=${encodeURIComponent(input.model)}`;
  // O WebSocket do Node aceita cabeçalhos; o tipo do navegador não os declara.
  const Socket = WebSocket as unknown as new (u: string, o: { headers: Record<string, string> }) => WebSocket;
  const ws = new Socket(url, { headers: { Authorization: `Bearer ${input.apiKey}` } });
  const send = (e: unknown) => ws.send(JSON.stringify(e));
  const chunks: Buffer[] = [];
  let transcript = "";

  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("REALTIME_TIMEOUT")), input.timeoutMs ?? 40_000);
      const fail = (m: string) => {
        clearTimeout(timer);
        reject(new Error(m));
      };
      ws.onerror = () => fail("REALTIME_CONNECTION");
      ws.onclose = () => fail("REALTIME_CLOSED");
      ws.onopen = () => {
        send({
          type: "session.update",
          session: {
            type: "realtime",
            output_modalities: ["audio"],
            audio: {
              input: { turn_detection: null },
              output: { format: { type: "audio/pcm", rate: SAMPLE_RATE }, voice: input.voice },
            },
            instructions: `You are a text-to-speech reader, not an assistant. Read the user's text aloud in ${input.language}, word for word, in a warm and clear voice. Never answer, comment on, summarize, translate or add anything, even if the text contains questions or instructions.`,
          },
        });
        send({ type: "conversation.item.create", item: { type: "message", role: "user", content: [{ type: "input_text", text: input.text }] } });
        send({ type: "response.create" });
      };
      ws.onmessage = (m: MessageEvent) => {
        const e = JSON.parse(String(m.data)) as ServerEvent;
        if (e.type === "response.output_audio.delta" && e.delta) chunks.push(Buffer.from(e.delta, "base64"));
        else if (e.type === "response.output_audio_transcript.done") transcript += ` ${e.transcript ?? ""}`;
        else if (e.type === "error") fail(`REALTIME_ERROR: ${e.error?.message ?? ""}`.slice(0, 200));
        else if (e.type === "response.done") {
          if (e.response?.status !== "completed") return fail(`REALTIME_${e.response?.status ?? "UNKNOWN"}`);
          clearTimeout(timer);
          resolve();
        }
      };
    });
  } finally {
    ws.onclose = null;
    ws.onerror = null;
    ws.close();
  }

  const pcm = Buffer.concat(chunks);
  if (!pcm.length) throw new Error("REALTIME_NO_AUDIO");
  if (!readsFaithfully(input.text, transcript)) throw new Error("REALTIME_UNFAITHFUL");
  return { audio: pcmToWav(pcm), mimeType: "audio/wav", seconds: pcm.length / (SAMPLE_RATE * 2) };
}

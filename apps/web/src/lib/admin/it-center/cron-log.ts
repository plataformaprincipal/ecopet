import { writeIntegrationLog } from "@/lib/integrations/log";

/** Registra cada execução de cron (início, duração, ok/erro) para o Centro de TI. Não muda a resposta. */
export async function recordCronRun(name: string, run: () => Promise<Response>): Promise<Response> {
  const started = Date.now();
  try {
    const res = await run();
    await writeIntegrationLog({
      integrationName: "cron",
      provider: "vercel",
      action: name,
      status: res.ok ? "OK" : "ERROR",
      message: `HTTP ${res.status}`,
      metadata: { durationMs: Date.now() - started },
    });
    return res;
  } catch (e) {
    await writeIntegrationLog({
      integrationName: "cron",
      provider: "vercel",
      action: name,
      status: "ERROR",
      errorCode: "CRON_EXCEPTION",
      message: e instanceof Error ? e.message.slice(0, 200) : "erro",
      metadata: { durationMs: Date.now() - started },
    });
    throw e;
  }
}

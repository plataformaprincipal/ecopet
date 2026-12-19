import "server-only";

import { prisma } from "@/lib/prisma";
import { getMercadoPagoEnvironment } from "@/lib/mercado-pago/config";
import { getMercadoPagoCheckoutOrderForUser } from "@/lib/mercado-pago/create-checkout-order";

/** Status locais ainda sem resposta definitiva do Mercado Pago. */
export const OPEN_PAYMENT_STATUSES = ["CREATED", "PENDING", "PROCESSING", "ACTION_REQUIRED"] as const;
/** Boleto pode compensar dias depois do vencimento. */
export const SYNC_LOOKBACK_DAYS = 10;
const MAX_PER_RUN = 150;
const CONCURRENCY = 5;
/** Folga dentro do maxDuration de 60 s do cron. */
const TIME_BUDGET_MS = 45_000;

type Candidate = { id: string; userId: string };

export type SyncReport = { checked: number; approved: number; failed: number; skipped: number };

/**
 * Consulta no Mercado Pago os pagamentos em aberto e aplica o status real.
 * É a rede de segurança do webhook: sem ela, um Pix pago depois de o cliente
 * fechar a página ficaria pendente e nada seria entregue.
 */
export async function syncOpenMercadoPagoPayments(deps?: {
  find?: () => Promise<Candidate[]>;
  check?: (c: Candidate) => Promise<string | null>;
  now?: () => number;
}): Promise<SyncReport> {
  const now = deps?.now ?? Date.now;
  const started = now();
  const find =
    deps?.find ??
    (async () => {
      const rows = await prisma.payment.findMany({
        where: {
          provider: "mercado_pago",
          environment: getMercadoPagoEnvironment(),
          status: { in: [...OPEN_PAYMENT_STATUSES] },
          createdAt: { gte: new Date(started - SYNC_LOOKBACK_DAYS * 86_400_000) },
          userId: { not: null },
          OR: [{ providerOrderId: { not: null } }, { providerPaymentId: { not: null } }],
        },
        select: { id: true, userId: true },
        orderBy: { createdAt: "desc" },
        take: MAX_PER_RUN,
      });
      return rows.filter((r): r is Candidate => Boolean(r.userId));
    });
  const check =
    deps?.check ??
    (async (c: Candidate) => (await getMercadoPagoCheckoutOrderForUser({ userId: c.userId, paymentId: c.id })).status);

  const queue = await find();
  const report: SyncReport = { checked: 0, approved: 0, failed: 0, skipped: 0 };
  async function worker() {
    for (;;) {
      if (now() - started > TIME_BUDGET_MS) return;
      const c = queue.shift();
      if (!c) return;
      try {
        const status = await check(c);
        report.checked += 1;
        if (status === "APPROVED") report.approved += 1;
      } catch {
        // Uma falha não impede os demais; a próxima execução tenta de novo.
        report.failed += 1;
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  report.skipped = queue.length;
  return report;
}

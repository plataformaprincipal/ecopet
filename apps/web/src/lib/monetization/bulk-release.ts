import "server-only";
import { listSkuStates, transitionSku } from "./registry";
import { runTestLab } from "./test-lab";

/**
 * Liberação em lote pelo Admin: roda o Test Lab real em cada oferta pronta
 * para teste que já tem tela de compra e, se passar, aprova e ativa com o
 * nome de quem clicou. Nada passa sem homologação real (mesmas regras do
 * fluxo unitário).
 */
export const PURCHASE_READY_FAMILIES = ["CRD"] as const;

export type BulkReleaseRow = { sku: string; name: string; result: string; activated: boolean; detail: string };

export async function bulkReleaseReady(params: { actorId: string; reason: string }): Promise<BulkReleaseRow[]> {
  const { rows } = await listSkuStates();
  const targets = rows.filter(
    (r) => r.lifecycle === "READY_FOR_TEST" && (PURCHASE_READY_FAMILIES as readonly string[]).includes(r.family)
  );
  const out: BulkReleaseRow[] = [];
  for (const r of targets) {
    try {
      const test = await runTestLab({ sku: r.sku, actorId: params.actorId, real: true });
      if (test.result !== "PASSED") {
        const bad = test.checks.find((c) => c.status !== "PASSED");
        out.push({ sku: r.sku, name: r.name, result: test.result, activated: false, detail: bad ? `${bad.id}: ${bad.evidence}` : "" });
        continue;
      }
      await transitionSku({ sku: r.sku, to: "PENDING_ADMIN_APPROVAL", actorId: params.actorId, reason: params.reason });
      await transitionSku({ sku: r.sku, to: "ACTIVE", actorId: params.actorId, reason: params.reason });
      out.push({ sku: r.sku, name: r.name, result: test.result, activated: true, detail: "" });
    } catch (e) {
      out.push({ sku: r.sku, name: r.name, result: "FAILED", activated: false, detail: e instanceof Error ? e.message.slice(0, 200) : "erro" });
    }
  }
  return out;
}

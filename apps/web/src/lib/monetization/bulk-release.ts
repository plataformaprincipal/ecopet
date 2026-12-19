import "server-only";
import { offerSpec } from "@/lib/offers/specs";
import { listSkuStates, transitionSku } from "./registry";
import { runTestLab } from "./test-lab";
import type { SkuState } from "./types";

/**
 * Liberação pelo Admin: roda o Test Lab real em cada oferta que já tem tela de
 * compra e entrega e, se passar, aprova e ativa com o nome de quem clicou. Nada
 * passa sem homologação real (mesmas regras do fluxo unitário).
 *
 * A tela chama uma oferta por vez: ofertas de IA levam de segundos a minutos e
 * não cabem todas em uma única requisição.
 */
export type BulkReleaseRow = { sku: string; name: string; result: string; activated: boolean; detail: string };

/** Estados de onde a auditoria ou uma versão antiga do código deixou a oferta parada. */
const RELEASABLE = new Set(["READY_FOR_TEST", "TEST_FAILED", "HOMOLOGATED", "IN_DEVELOPMENT", "INTEGRATION_REQUIRED", "CATALOG_ONLY"]);

export function isReleasable(r: Pick<SkuState, "sku" | "family" | "lifecycle">): boolean {
  return RELEASABLE.has(r.lifecycle) && (r.family === "CRD" || Boolean(offerSpec(r.sku)));
}

export async function listReleasable() {
  const { rows } = await listSkuStates();
  return rows.filter(isReleasable).map((r) => ({ sku: r.sku, name: r.name }));
}

export async function releaseSku(params: { sku: string; actorId: string; reason: string }): Promise<BulkReleaseRow> {
  const { rows } = await listSkuStates();
  const r = rows.find((x) => x.sku === params.sku);
  if (!r || !isReleasable(r)) return { sku: params.sku, name: r?.name ?? params.sku, result: "BLOCKED", activated: false, detail: "Oferta fora da lista de liberação." };
  const row = { sku: r.sku, name: r.name };
  try {
    if (r.lifecycle !== "READY_FOR_TEST" && r.lifecycle !== "TEST_FAILED") {
      await transitionSku({ sku: r.sku, to: "READY_FOR_TEST", actorId: params.actorId, reason: "Executor implementado no motor de ofertas" });
    }
    const test = await runTestLab({ sku: r.sku, actorId: params.actorId, real: true });
    if (test.result !== "PASSED") {
      const bad = test.checks.find((c) => c.status !== "PASSED");
      return { ...row, result: test.result, activated: false, detail: bad ? `${bad.id}: ${bad.evidence}` : "" };
    }
    await transitionSku({ sku: r.sku, to: "PENDING_ADMIN_APPROVAL", actorId: params.actorId, reason: params.reason });
    await transitionSku({ sku: r.sku, to: "ACTIVE", actorId: params.actorId, reason: params.reason });
    return { ...row, result: test.result, activated: true, detail: "" };
  } catch (e) {
    return { ...row, result: "FAILED", activated: false, detail: e instanceof Error ? e.message.slice(0, 200) : "erro" };
  }
}

import "server-only";
import { isSellableLifecycle } from "./lifecycle";
import { lifecycleMap } from "./registry";
import type { Lifecycle } from "./types";

export type SellableCheck = { sellable: boolean; lifecycle: Lifecycle | null };

/**
 * Gate único de venda da política de monetização: só SKU ACTIVE é vendável.
 * SKU fora do catálogo oficial → não vendável. Falha ao ler o registro →
 * não vendável (fail-closed), exceto SKUs herdados que a auditoria marcou
 * ACTIVE, para que uma indisponibilidade do banco não derrube o que já vendia.
 */
export async function checkSkuSellable(sku: string): Promise<SellableCheck> {
  try {
    const map = await lifecycleMap();
    const lifecycle = map.get(sku) ?? null;
    return { sellable: lifecycle ? isSellableLifecycle(lifecycle) : false, lifecycle };
  } catch {
    const { skuProfile } = await import("./classify");
    const p = skuProfile(sku);
    return { sellable: Boolean(p && p.grandfathered && p.defaultLifecycle === "ACTIVE"), lifecycle: p?.defaultLifecycle ?? null };
  }
}

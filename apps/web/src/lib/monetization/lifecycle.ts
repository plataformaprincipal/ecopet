/**
 * Máquina de estados do SKU. Regras da política:
 *  - HOMOLOGATED só é atingido pelo Test Lab (todas as suítes obrigatórias PASSED).
 *  - ACTIVE só com aprovação explícita de um Admin e homologação válida.
 *  - Nenhuma ativação automática por cadastro.
 */
import type { Lifecycle, TestResult } from "./types";

const PREPARATION: Lifecycle[] = [
  "DRAFT",
  "CATALOG_ONLY",
  "IN_DEVELOPMENT",
  "INTEGRATION_REQUIRED",
  "CREDENTIALS_REQUIRED",
  "CONTRACT_REQUIRED",
  "LEGAL_REVIEW_REQUIRED",
];

/** Destinos que o Admin pode escolher manualmente a partir de cada estado. */
const MANUAL: Record<Lifecycle, Lifecycle[]> = {
  DRAFT: [...PREPARATION, "READY_FOR_TEST", "DISCONTINUED"],
  CATALOG_ONLY: [...PREPARATION, "READY_FOR_TEST", "DISCONTINUED"],
  IN_DEVELOPMENT: [...PREPARATION, "READY_FOR_TEST", "DISCONTINUED"],
  INTEGRATION_REQUIRED: [...PREPARATION, "READY_FOR_TEST", "DISCONTINUED"],
  CREDENTIALS_REQUIRED: [...PREPARATION, "READY_FOR_TEST", "DISCONTINUED"],
  CONTRACT_REQUIRED: [...PREPARATION, "READY_FOR_TEST", "DISCONTINUED"],
  LEGAL_REVIEW_REQUIRED: [...PREPARATION, "READY_FOR_TEST", "DISCONTINUED"],
  READY_FOR_TEST: [...PREPARATION, "DISCONTINUED"],
  TESTING: [],
  TEST_FAILED: [...PREPARATION, "READY_FOR_TEST", "DISCONTINUED"],
  HOMOLOGATED: ["PENDING_ADMIN_APPROVAL", "READY_FOR_TEST", ...PREPARATION, "DISCONTINUED"],
  PENDING_ADMIN_APPROVAL: ["ACTIVE", "READY_FOR_TEST", ...PREPARATION, "DISCONTINUED"],
  ACTIVE: ["ACTIVE", "SUSPENDED", "DISCONTINUED"],
  SUSPENDED: ["ACTIVE", "READY_FOR_TEST", ...PREPARATION, "DISCONTINUED"],
  DISCONTINUED: ["DRAFT"],
};

export type TransitionContext = {
  actorId: string | null;
  reason: string | null;
  /** Último resultado do Test Lab e quando ocorreu. */
  lastTestResult: TestResult | null;
  lastTestAt: Date | null;
  homologatedAt: Date | null;
  /** SKU estava ACTIVE antes da política (aprovação formal de herdado). */
  grandfathered: boolean;
  now?: Date;
};

export type TransitionCheck = { ok: true } | { ok: false; code: string };

/** Validade da homologação para aprovar/reativar. */
export const HOMOLOGATION_VALID_DAYS = 30;

export function allowedTargets(from: Lifecycle): Lifecycle[] {
  return [...new Set(MANUAL[from])].filter((s) => s !== from || from === "ACTIVE");
}

function testIsFresh(ctx: TransitionContext): boolean {
  if (ctx.lastTestResult !== "PASSED" || !ctx.lastTestAt) return false;
  const now = ctx.now ?? new Date();
  return now.getTime() - ctx.lastTestAt.getTime() <= HOMOLOGATION_VALID_DAYS * 86_400_000;
}

export function checkTransition(from: Lifecycle, to: Lifecycle, ctx: TransitionContext): TransitionCheck {
  if (!ctx.actorId) return { ok: false, code: "ACTOR_REQUIRED" };
  if (!MANUAL[from].includes(to)) return { ok: false, code: "TRANSITION_NOT_ALLOWED" };
  if (to === "HOMOLOGATED" || to === "TESTING" || to === "TEST_FAILED") return { ok: false, code: "TEST_LAB_ONLY" };

  if (to === "ACTIVE") {
    // Aprovação formal de SKU herdado: exige motivo, não reabre venda nova.
    if (from === "ACTIVE") {
      if (!ctx.grandfathered) return { ok: false, code: "ALREADY_ACTIVE" };
      if (!ctx.reason?.trim()) return { ok: false, code: "REASON_REQUIRED" };
      return { ok: true };
    }
    if (!ctx.homologatedAt) return { ok: false, code: "NOT_HOMOLOGATED" };
    if (!testIsFresh(ctx)) return { ok: false, code: "TEST_EVIDENCE_STALE" };
    if (!ctx.reason?.trim()) return { ok: false, code: "REASON_REQUIRED" };
  }

  if ((to === "SUSPENDED" || to === "DISCONTINUED") && !ctx.reason?.trim()) {
    return { ok: false, code: "REASON_REQUIRED" };
  }
  return { ok: true };
}

/** Resultado do Test Lab → próximo estado. Só age sobre READY_FOR_TEST/TESTING/TEST_FAILED. */
export function stateAfterTest(from: Lifecycle, result: TestResult): Lifecycle {
  if (!["READY_FOR_TEST", "TESTING", "TEST_FAILED"].includes(from)) return from;
  if (result === "PASSED") return "HOMOLOGATED";
  if (result === "BLOCKED" || result === "NOT_TESTED" || result === "PARTIAL") return from === "TESTING" ? "READY_FOR_TEST" : from;
  return "TEST_FAILED";
}

/** Único critério de venda. */
export function isSellableLifecycle(state: Lifecycle): boolean {
  return state === "ACTIVE";
}

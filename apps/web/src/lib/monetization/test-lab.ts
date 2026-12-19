import "server-only";
import { prisma } from "@/lib/prisma";
import { getCatalogBySku } from "@/lib/pricing/catalog";
import { refundRule } from "./refund";
import { commercialOffer } from "./commercial-table";
import {
  isCloudinaryConfigured,
  isEmailConfigured,
  isGoogleMapsConfigured,
  isMercadoPagoConfigured,
  isOpenAiConfigured,
  isSupabaseStorageConfigured,
} from "@/lib/integrations/env-check";
import { getProductDefBySku } from "@/lib/ai-commerce/catalog";
import { pfoAiModule } from "@/lib/ai-pfo/modules";
import { runStructuredCapability } from "@/lib/ai-commerce/openai-gateway";
import { executorStatus, selfTestOffer } from "@/lib/offers/selftest";
import { NOT_BUILT, isPartnerOffer, offerSpec } from "@/lib/offers/specs";
import { getSkuState, recordTestRun } from "./registry";
import type { IntegrationCode, RequirementCode, SkuState, TestModality, TestResult } from "./types";

/**
 * EccoPet Test Lab — testes reais por SKU. Cada check registra o que foi
 * efetivamente verificado ("evidence"). Nada é simulado:
 *  - CONFIG/CREDENTIALS/REQUIREMENTS/EXECUTOR são verificações internas
 *    (UNIT_TEST) — leem catálogo, variáveis de ambiente e banco, sem chamada externa.
 *  - REAL_EXECUTION executa o executor de verdade (ex.: OpenAI) com um payload
 *    de teste fixo. Só roda quando o Admin pede, pois consome tokens.
 * Homologação (PASSED) exige todas as verificações internas OK **e** uma execução real OK.
 */

export type CheckStatus = "PASSED" | "FAILED" | "BLOCKED";
export type LabCheck = { id: string; group: string; status: CheckStatus; evidence: string };

function check(group: string, id: string, ok: boolean | "blocked", evidence: string): LabCheck {
  return { id, group, status: ok === "blocked" ? "BLOCKED" : ok ? "PASSED" : "FAILED", evidence };
}

/** Integrações sem implementação no código: não há o que testar → BLOCKED. */
const NOT_IMPLEMENTED: IntegrationCode[] = [
  "TELEHEALTH_VIDEO",
  "INSURER_API",
  "IOT_VENDOR",
  "ADS_META",
  "ADS_GOOGLE",
  "ADS_TIKTOK",
  "SPEECH_TO_TEXT",
  "VIDEO_GENERATION",
];

function integrationCheck(code: IntegrationCode): LabCheck {
  const env = process.env;
  switch (code) {
    case "MERCADO_PAGO": {
      const token = isMercadoPagoConfigured(env);
      const webhook = Boolean(env.MERCADO_PAGO_WEBHOOK_SECRET?.trim());
      return check("credentials", code, token && webhook, `access_token=${token ? "configurado" : "ausente"}; webhook_secret=${webhook ? "configurado" : "ausente"}`);
    }
    case "OPENAI":
      return check("credentials", code, isOpenAiConfigured(env), `OPENAI_API_KEY ${isOpenAiConfigured(env) ? "configurada" : "ausente"}`);
    case "EMAIL":
      return check("credentials", code, isEmailConfigured(env), `Resend/SMTP ${isEmailConfigured(env) ? "configurado" : "ausente"}`);
    case "STORAGE": {
      const ok = isCloudinaryConfigured(env) || isSupabaseStorageConfigured(env);
      return check("credentials", code, ok, `armazenamento ${ok ? "configurado" : "ausente"}`);
    }
    case "MAPS":
      return check("credentials", code, isGoogleMapsConfigured(env), `Google Maps ${isGoogleMapsConfigured(env) ? "configurado" : "ausente"}`);
    case "SELLER_MP_OAUTH": {
      const ok = Boolean(env.MERCADO_PAGO_CLIENT_ID?.trim() && env.MERCADO_PAGO_CLIENT_SECRET?.trim());
      return check("credentials", code, ok, `OAuth marketplace MP ${ok ? "configurado" : "ausente"}`);
    }
    case "LOGISTICS":
      return check("credentials", code, "blocked", "Sem integração logística (frete/rastreio) implementada; entrega combinada pelo vendedor.");
    default:
      if (NOT_IMPLEMENTED.includes(code)) {
        return check("credentials", code, "blocked", "Integração ainda não implementada no código.");
      }
      return check("credentials", code, "blocked", "Integração sem verificação definida.");
  }
}

async function requirementCheck(code: RequirementCode, state: SkuState, attestations: Record<string, unknown>): Promise<LabCheck> {
  const attested = attestations[code] as { by?: string; at?: string; note?: string } | undefined;
  switch (code) {
    case "SELLER_MP_CONNECTED": {
      const n = await prisma.partnerMpConnection.count({ where: { status: "CONNECTED", mpUserId: { not: null } } });
      return check("requirements", code, n > 0, `${n} vendedor(es) com Mercado Pago conectado`);
    }
    case "PROVIDER_APPROVED": {
      const n = await prisma.partnerProfile.count({ where: { verificationStatus: "APPROVED" } });
      return check("requirements", code, n > 0, `${n} parceiro(s) aprovado(s)`);
    }
    case "LICENSED_VET_CRMV": {
      const n = await prisma.veterinarianProfile.count({ where: { crmv: { not: "" } } });
      return check("requirements", code, n > 0, `${n} veterinário(s) com CRMV cadastrado`);
    }
    default:
      if (attested?.by && attested.at) {
        return check("requirements", code, true, `Atestado pelo Admin ${attested.by} em ${attested.at}${attested.note ? `: ${attested.note}` : ""}`);
      }
      return check("requirements", code, "blocked", "Exige comprovação documental (contrato/licença/revisão) registrada pelo Admin.");
  }
  void state;
}

function configChecks(state: SkuState): LabCheck[] {
  const item = state.source === "LEGACY" ? getCatalogBySku(state.sku) : null;
  const offer = state.source === "TABLE" ? commercialOffer(state.sku) : null;
  const out: LabCheck[] = [];
  out.push(
    check(
      "config",
      "CATALOG_ITEM",
      Boolean(item || offer),
      item ? `SKU no catálogo oficial (${item.suite})` : offer ? `oferta da tabela comercial (${offer.family})` : "SKU fora do catálogo"
    )
  );
  const partnerPriced = state.billingCycle === "partner";
  const priced = partnerPriced || (state.priceCents !== null && (state.priceCents > 0 || Boolean(item?.allowZero) || state.billingCycle === "free"));
  out.push(
    check(
      "config",
      "PRICE_DEFINED",
      priced,
      partnerPriced ? "preço definido pelo parceiro" : priced ? `preço ${(state.priceCents! / 100).toFixed(2)} BRL` : "sem preço definido"
    )
  );
  out.push(check("config", "EXECUTOR_DEFINED", Boolean(state.executor), `executor ${state.executor}`));
  out.push(check("config", "DELIVERABLES_DEFINED", state.deliverables.length > 0, state.deliverables.join(", ") || "nenhum entregável definido"));
  const refund = refundRule(state);
  out.push(check("config", "REFUND_POLICY", Boolean(refund), refund ?? "sem política de reembolso específica"));
  return out;
}

async function executorChecks(state: SkuState): Promise<LabCheck[]> {
  if (state.source === "TABLE" && (offerSpec(state.sku) || isPartnerOffer(state.sku) || NOT_BUILT[state.sku])) {
    const s = await executorStatus(state.sku);
    return [check("executor", "OFFER_ENGINE", s.ok, s.evidence)];
  }
  if (state.sku.startsWith("AI_")) {
    const def = getProductDefBySku(state.sku);
    return [check("executor", "AI_COMMERCE_TOOL", Boolean(def), def ? `ferramenta ${def.name} (${state.executorRef})` : "ferramenta não encontrada")];
  }
  if (state.sku.startsWith("AI-")) {
    const mod = pfoAiModule(state.sku);
    if (!mod) return [check("executor", "PFO_MODULE", false, "módulo PFO não encontrado")];
    if (mod.professionalAct) return [check("executor", "PFO_MODULE", "blocked", mod.blockedReason ?? "ato profissional")];
    const ownProtocol = mod.capabilityId.startsWith("pfo.");
    return [
      check(
        "executor",
        "PFO_PROTOCOL",
        ownProtocol,
        ownProtocol ? `prompt/schema próprio (${mod.capabilityId})` : `capability ${mod.capabilityId} cai no prompt clínico do EccoVet: produto entregaria resultado errado`
      ),
    ];
  }
  if (state.source === "TABLE" && state.executorRef?.startsWith("AI_")) {
    const def = getProductDefBySku(state.executorRef);
    return [
      check(
        "executor",
        "AI_COMMERCE_TOOL",
        Boolean(def),
        def ? `executor da ferramenta ${def.name} (${state.executorRef}); falta adequar escopo e entregáveis à tabela` : "ferramenta não encontrada"
      ),
    ];
  }
  if (state.executorRef === "health-cases") {
    return [check("executor", "HEALTH_CASE_FLOW", true, "fluxo de caso clínico (rascunho IA + revisão por veterinário) em commerce-catalog/health-cases.ts")];
  }
  if (state.sku.startsWith("MKT-") || state.sku === "MKP-01" || state.sku === "MKP-02") {
    return [check("executor", "MARKETPLACE_ORDER_FLOW", true, "fluxo de pedido do marketplace (carrinho → checkout MP → pedido do vendedor)")];
  }
  if (state.family === "CRD") {
    return [check("executor", "AGENT_CREDIT_LEDGER", true, "pedido AI_CREDIT → checkout Mercado Pago → créditos no razão do EccoPet Agent (reserva, débito, devolução e estorno)")];
  }
  if (state.executor === "SUBSCRIPTION_ENTITLEMENT") {
    return [check("executor", "ENTITLEMENT_GRANT", "blocked", "Assinatura concedida (CatalogSubscription), mas os benefícios do plano não estão mapeados a funcionalidades.")];
  }
  return [check("executor", "EXECUTOR_IMPLEMENTED", "blocked", "Executor deste SKU ainda não implementado no código.")];
}

const REAL_PAYLOAD = {
  test: true,
  note: "Execução de homologação do EccoPet Test Lab. Dados fictícios identificados como teste.",
  pet: { name: "Teste", species: "dog", ageYears: 5 },
  request: "Organize as informações abaixo e indique próximos passos.",
  data: ["Vacina V10 aplicada em 2026-03-10", "Peso 12 kg", "Sem queixas atuais"],
};

async function realExecution(state: SkuState, actorId: string): Promise<LabCheck> {
  if (state.family === "CRD") {
    const { selfTestAgentCreditLedger } = await import("@/lib/agent/credit-checkout");
    const r = await selfTestAgentCreditLedger(actorId, state.sku);
    return check("execution", "REAL_EXECUTION", r.ok, r.detail);
  }
  if (state.source === "TABLE" && offerSpec(state.sku)) {
    const r = await selfTestOffer(state.sku, actorId);
    return check("execution", "REAL_EXECUTION", r.ok, r.detail);
  }
  const mod = state.sku.startsWith("AI-") ? pfoAiModule(state.sku) : undefined;
  if (!mod || mod.professionalAct || !mod.capabilityId.startsWith("pfo.")) {
    return check("execution", "REAL_EXECUTION", "blocked", "Execução real automatizada ainda não disponível para este executor.");
  }
  const started = Date.now();
  try {
    const result = await runStructuredCapability({
      capabilityId: mod.capabilityId,
      promptVersion: "test-lab-v1",
      userPayload: REAL_PAYLOAD,
      context: {},
    });
    const out = (result.output ?? {}) as Record<string, unknown>;
    const required = ["summary", "organized", "nextSteps", "limitations"];
    const missing = required.filter((k) => out[k] === undefined || out[k] === null || out[k] === "");
    const summary = typeof out.summary === "string" ? out.summary.slice(0, 160) : "";
    return check(
      "execution",
      "REAL_EXECUTION",
      missing.length === 0,
      missing.length
        ? `modelo ${result.model} respondeu sem: ${missing.join(", ")}`
        : `modelo ${result.model} em ${Date.now() - started} ms; resumo: "${summary}"`
    );
  } catch (e) {
    return check("execution", "REAL_EXECUTION", false, `falha na execução: ${e instanceof Error ? e.message.slice(0, 200) : "erro"}`);
  }
}

export function summarize(checks: LabCheck[], realRequested: boolean): { result: TestResult; modality: TestModality } {
  const failed = checks.some((c) => c.status === "FAILED");
  const blocked = checks.some((c) => c.status === "BLOCKED");
  const real = checks.find((c) => c.id === "REAL_EXECUTION");
  const modality: TestModality = real && real.status !== "BLOCKED" ? "REAL_EXECUTION_TEST" : "UNIT_TEST";
  if (failed) return { result: "FAILED", modality };
  if (blocked) return { result: "BLOCKED", modality };
  if (!realRequested || !real || real.status !== "PASSED") return { result: "PARTIAL", modality };
  return { result: "PASSED", modality };
}

export async function runTestLab(params: { sku: string; actorId: string; real: boolean }) {
  const state = await getSkuState(params.sku);
  if (!state) throw new Error("SKU_UNKNOWN");
  const started = Date.now();
  let attestations: Record<string, unknown> = {};
  try {
    const row = await prisma.monetizationSku.findUnique({ where: { sku: params.sku }, select: { config: true } });
    attestations = (((row?.config ?? {}) as Record<string, unknown>).attestations ?? {}) as Record<string, unknown>;
  } catch {
    attestations = {};
  }
  const checks: LabCheck[] = [
    ...configChecks(state),
    ...state.integrations.map(integrationCheck),
    ...(await Promise.all(state.requirements.map((r) => requirementCheck(r, state, attestations)))),
    ...(await executorChecks(state)),
  ];
  const internalOk = checks.every((c) => c.status === "PASSED");
  if (params.real) {
    checks.push(
      internalOk
        ? await realExecution(state, params.actorId)
        : check("execution", "REAL_EXECUTION", "blocked", "Não executado: há verificações internas pendentes.")
    );
  }
  const { result, modality } = summarize(checks, params.real);
  const saved = await recordTestRun({
    sku: params.sku,
    actorId: params.actorId,
    suite: params.real ? "FULL" : "INTERNAL",
    modality,
    result,
    checks,
    durationMs: Date.now() - started,
  });
  return { result, modality, checks, from: saved.from, to: saved.to, runId: saved.run.id };
}

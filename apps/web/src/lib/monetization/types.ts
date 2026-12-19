/**
 * Política de monetização premium — tipos do registro único de SKUs.
 * Espelha os enums Prisma (MonetizationLifecycle etc.) como listas puras para
 * que o código funcione e seja testável mesmo antes da migração ser aplicada.
 */

export const LIFECYCLE_STATES = [
  "DRAFT",
  "CATALOG_ONLY",
  "IN_DEVELOPMENT",
  "INTEGRATION_REQUIRED",
  "CREDENTIALS_REQUIRED",
  "CONTRACT_REQUIRED",
  "LEGAL_REVIEW_REQUIRED",
  "READY_FOR_TEST",
  "TESTING",
  "TEST_FAILED",
  "HOMOLOGATED",
  "PENDING_ADMIN_APPROVAL",
  "ACTIVE",
  "SUSPENDED",
  "DISCONTINUED",
] as const;
export type Lifecycle = (typeof LIFECYCLE_STATES)[number];

export const EXECUTOR_MODALITIES = [
  "INTERNAL_NATIVE",
  "INTERNAL_AI",
  "EXTERNAL_API",
  "MCP_AGENT",
  "AUTOMATION_WORKFLOW",
  "HUMAN_PROVIDER",
  "HYBRID_EXECUTION",
  "DIGITAL_CONTENT",
  "PHYSICAL_FULFILLMENT",
  "SUBSCRIPTION_ENTITLEMENT",
] as const;
export type Executor = (typeof EXECUTOR_MODALITIES)[number];

export const TEST_MODALITIES = [
  "MOCK_TEST",
  "UNIT_TEST",
  "INTEGRATION_TEST",
  "SANDBOX_TEST",
  "REAL_EXECUTION_TEST",
  "END_TO_END_TEST",
  "PRODUCTION_VERIFICATION",
] as const;
export type TestModality = (typeof TEST_MODALITIES)[number];

export const TEST_RESULTS = ["PASSED", "FAILED", "PARTIAL", "BLOCKED", "NOT_TESTED"] as const;
export type TestResult = (typeof TEST_RESULTS)[number];

/** Integrações externas que um SKU pode exigir. Rótulos em i18n: mon.int.<code>. */
export const INTEGRATION_CODES = [
  "MERCADO_PAGO",
  "OPENAI",
  "EMAIL",
  "STORAGE",
  "MAPS",
  "SELLER_MP_OAUTH",
  "TELEHEALTH_VIDEO",
  "INSURER_API",
  "IOT_VENDOR",
  "ADS_META",
  "ADS_GOOGLE",
  "ADS_TIKTOK",
  "LOGISTICS",
  "SPEECH_TO_TEXT",
  "VIDEO_GENERATION",
] as const;
export type IntegrationCode = (typeof INTEGRATION_CODES)[number];

/** Requisitos não técnicos (contratos, licenças, revisão). i18n: mon.req.<code>. */
export const REQUIREMENT_CODES = [
  "SELLER_MP_CONNECTED",
  "PROVIDER_APPROVED",
  "LICENSED_VET_CRMV",
  "RADIOLOGIST",
  "INSURER_CONTRACT",
  "SUSEP_LEGAL_REVIEW",
  "IOT_SUPPLIER_CONTRACT",
  "ADS_ACCOUNT_ACCESS",
  "API_KEYS_PORTAL",
  "PLAN_BENEFITS_MAPPED",
  "HUMAN_REVIEW",
  "COMMERCIAL_TABLE_PRICE",
  "TEAM_CAPACITY",
] as const;
export type RequirementCode = (typeof REQUIREMENT_CODES)[number];

/** Entregáveis ao cliente. i18n: mon.del.<code>. */
export const DELIVERABLE_CODES = [
  "PHYSICAL_GOODS",
  "SERVICE_APPOINTMENT",
  "AI_REPORT_PDF",
  "AI_WORKBOOK_XLSX",
  "STRUCTURED_RESULT",
  "SUBSCRIPTION_ACCESS",
  "HEALTH_CASE",
  "PROFESSIONAL_DOCUMENT",
  "POLICY_DOCUMENT",
  "CAMPAIGN",
  "CREATIVE_ASSETS",
  "DEVICE_DATA",
  "API_ACCESS",
] as const;
export type DeliverableCode = (typeof DELIVERABLE_CODES)[number];

export type SkuProfile = {
  sku: string;
  name: string;
  suite: string;
  /** TABLE = oferta da tabela comercial premium (18/12/2026); LEGACY = catálogo oficial BR-2026.08-v1. */
  source: "TABLE" | "LEGACY";
  /** Família comercial (código da tabela) ou suíte legada. */
  family: string;
  /** LEGACY: oferta da tabela que substitui este SKU. */
  supersededBy: string | null;
  /** TABLE: SKUs legados que esta oferta substitui. */
  replaces: string[];
  annualPriceCents: number | null;
  executor: Executor;
  /** Estado inicial sugerido pela auditoria (antes de qualquer decisão do Admin). */
  defaultLifecycle: Lifecycle;
  /**
   * true = já era vendido e funcionava antes desta política (fluxo real testado).
   * Continua ACTIVE para não quebrar produção, mas aparece no Admin como
   * "aprovação formal pendente".
   */
  grandfathered: boolean;
  integrations: IntegrationCode[];
  requirements: RequirementCode[];
  deliverables: DeliverableCode[];
  /** Código interno do executor real, quando existe (capabilityId, kind de caso clínico…). */
  executorRef: string | null;
  /** Comissão EccoPet da política nova, em bps. null = segue contrato (seguros) ou receita própria. */
  policyCommissionBps: number | null;
  priceCents: number | null;
  billingCycle: string | null;
};

export type SkuState = SkuProfile & {
  lifecycle: Lifecycle;
  persisted: boolean;
  approvedAt: string | null;
  approvedById: string | null;
  homologatedAt: string | null;
  homologatedById: string | null;
  lastTest: { id: string; result: TestResult; createdAt: string; modality: TestModality } | null;
  notes: string | null;
};

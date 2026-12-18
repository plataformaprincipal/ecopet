-- CreateEnum
CREATE TYPE "MonetizationLifecycle" AS ENUM ('DRAFT', 'CATALOG_ONLY', 'IN_DEVELOPMENT', 'INTEGRATION_REQUIRED', 'CREDENTIALS_REQUIRED', 'CONTRACT_REQUIRED', 'LEGAL_REVIEW_REQUIRED', 'READY_FOR_TEST', 'TESTING', 'TEST_FAILED', 'HOMOLOGATED', 'PENDING_ADMIN_APPROVAL', 'ACTIVE', 'SUSPENDED', 'DISCONTINUED');

-- CreateEnum
CREATE TYPE "MonetizationExecutor" AS ENUM ('INTERNAL_NATIVE', 'INTERNAL_AI', 'EXTERNAL_API', 'MCP_AGENT', 'AUTOMATION_WORKFLOW', 'HUMAN_PROVIDER', 'HYBRID_EXECUTION', 'DIGITAL_CONTENT', 'PHYSICAL_FULFILLMENT', 'SUBSCRIPTION_ENTITLEMENT');

-- CreateEnum
CREATE TYPE "MonetizationTestModality" AS ENUM ('MOCK_TEST', 'UNIT_TEST', 'INTEGRATION_TEST', 'SANDBOX_TEST', 'REAL_EXECUTION_TEST', 'END_TO_END_TEST', 'PRODUCTION_VERIFICATION');

-- CreateEnum
CREATE TYPE "MonetizationTestResult" AS ENUM ('PASSED', 'FAILED', 'PARTIAL', 'BLOCKED', 'NOT_TESTED');

-- CreateTable
CREATE TABLE "MonetizationSku" (
    "id" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "lifecycle" "MonetizationLifecycle" NOT NULL DEFAULT 'DRAFT',
    "executor" "MonetizationExecutor" NOT NULL,
    "config" JSONB,
    "notes" TEXT,
    "homologatedAt" TIMESTAMP(3),
    "homologatedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "approvedById" TEXT,
    "lastTestRunId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MonetizationSku_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MonetizationSkuEvent" (
    "id" TEXT NOT NULL,
    "skuId" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "fromState" TEXT,
    "toState" TEXT,
    "reason" TEXT,
    "evidence" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MonetizationSkuEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MonetizationTestRun" (
    "id" TEXT NOT NULL,
    "skuId" TEXT NOT NULL,
    "actorId" TEXT,
    "suite" TEXT NOT NULL,
    "modality" "MonetizationTestModality" NOT NULL,
    "result" "MonetizationTestResult" NOT NULL,
    "checks" JSONB NOT NULL,
    "durationMs" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MonetizationTestRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MonetizationSku_sku_key" ON "MonetizationSku"("sku");

-- CreateIndex
CREATE INDEX "MonetizationSku_lifecycle_idx" ON "MonetizationSku"("lifecycle");

-- CreateIndex
CREATE INDEX "MonetizationSku_executor_idx" ON "MonetizationSku"("executor");

-- CreateIndex
CREATE INDEX "MonetizationSkuEvent_skuId_createdAt_idx" ON "MonetizationSkuEvent"("skuId", "createdAt");

-- CreateIndex
CREATE INDEX "MonetizationTestRun_skuId_createdAt_idx" ON "MonetizationTestRun"("skuId", "createdAt");

-- AddForeignKey
ALTER TABLE "MonetizationSkuEvent" ADD CONSTRAINT "MonetizationSkuEvent_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "MonetizationSku"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MonetizationTestRun" ADD CONSTRAINT "MonetizationTestRun_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "MonetizationSku"("id") ON DELETE CASCADE ON UPDATE CASCADE;


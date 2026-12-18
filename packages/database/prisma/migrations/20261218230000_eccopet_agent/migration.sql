-- CreateEnum
CREATE TYPE "AgentScope" AS ENUM ('USER', 'CORPORATE');

-- CreateEnum
CREATE TYPE "AgentRunStatus" AS ENUM ('RUNNING', 'AWAITING_APPROVAL', 'COMPLETED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AgentStepKind" AS ENUM ('TOOL', 'APPROVAL', 'DELIVERABLE', 'ANSWER', 'ERROR');

-- CreateEnum
CREATE TYPE "AgentStepStatus" AS ENUM ('RUNNING', 'DONE', 'FAILED', 'AWAITING_APPROVAL', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "AgentRun" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "scope" "AgentScope" NOT NULL DEFAULT 'USER',
    "department" TEXT,
    "title" TEXT NOT NULL,
    "goal" TEXT NOT NULL,
    "status" "AgentRunStatus" NOT NULL DEFAULT 'RUNNING',
    "inputMode" TEXT NOT NULL DEFAULT 'text',
    "locale" TEXT NOT NULL DEFAULT 'pt-BR',
    "model" TEXT,
    "answer" TEXT,
    "error" TEXT,
    "creditsReserved" INTEGER NOT NULL DEFAULT 0,
    "creditsCharged" INTEGER NOT NULL DEFAULT 0,
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "costUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "AgentRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentStep" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "index" INTEGER NOT NULL,
    "kind" "AgentStepKind" NOT NULL,
    "status" "AgentStepStatus" NOT NULL,
    "toolName" TEXT,
    "title" TEXT NOT NULL,
    "input" JSONB,
    "output" JSONB,
    "sensitive" BOOLEAN NOT NULL DEFAULT false,
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "latencyMs" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentDeliverable" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentDeliverable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentCreditEntry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "delta" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "reference" TEXT,
    "runId" TEXT,
    "note" TEXT,
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentCreditEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentMcpServer" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "authEnvVar" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "scope" TEXT NOT NULL DEFAULT 'CORPORATE',
    "departments" JSONB,
    "allowedTools" JSONB,
    "safeTools" JSONB,
    "toolCache" JSONB,
    "toolCacheAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentMcpServer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentSetting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentSetting_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "AgentRun_userId_createdAt_idx" ON "AgentRun"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AgentRun_scope_createdAt_idx" ON "AgentRun"("scope", "createdAt");

-- CreateIndex
CREATE INDEX "AgentRun_status_idx" ON "AgentRun"("status");

-- CreateIndex
CREATE INDEX "AgentStep_status_idx" ON "AgentStep"("status");

-- CreateIndex
CREATE UNIQUE INDEX "AgentStep_runId_index_key" ON "AgentStep"("runId", "index");

-- CreateIndex
CREATE INDEX "AgentDeliverable_userId_createdAt_idx" ON "AgentDeliverable"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AgentDeliverable_runId_idx" ON "AgentDeliverable"("runId");

-- CreateIndex
CREATE UNIQUE INDEX "AgentCreditEntry_reference_key" ON "AgentCreditEntry"("reference");

-- CreateIndex
CREATE INDEX "AgentCreditEntry_userId_createdAt_idx" ON "AgentCreditEntry"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AgentCreditEntry_runId_idx" ON "AgentCreditEntry"("runId");

-- CreateIndex
CREATE UNIQUE INDEX "AgentMcpServer_slug_key" ON "AgentMcpServer"("slug");

-- AddForeignKey
ALTER TABLE "AgentRun" ADD CONSTRAINT "AgentRun_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentStep" ADD CONSTRAINT "AgentStep_runId_fkey" FOREIGN KEY ("runId") REFERENCES "AgentRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentDeliverable" ADD CONSTRAINT "AgentDeliverable_runId_fkey" FOREIGN KEY ("runId") REFERENCES "AgentRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentCreditEntry" ADD CONSTRAINT "AgentCreditEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Segurança (padrão desde 20261218210000_lockdown_data_api): tabelas novas
-- nascem com RLS ligado. O app acessa via Prisma (postgres, BYPASSRLS);
-- anon/authenticated não têm grants nem políticas → Data API não lê nada.
ALTER TABLE "AgentRun" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AgentStep" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AgentDeliverable" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AgentCreditEntry" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AgentMcpServer" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AgentSetting" ENABLE ROW LEVEL SECURITY;

-- Motor de ofertas: compra, execução, entrega, veiculação, parceiros externos, API, Academy, CRM e agendamento.
-- Só cria tabelas novas; não altera nem remove dados existentes.

CREATE TABLE "OfferPurchase" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'AWAITING_INPUT',
    "source" TEXT NOT NULL DEFAULT 'ORDER',
    "cycle" TEXT NOT NULL DEFAULT 'once',
    "priceCents" INTEGER NOT NULL DEFAULT 0,
    "petId" TEXT,
    "orderId" TEXT,
    "orderItemId" TEXT,
    "planPurchaseId" TEXT,
    "input" JSONB,
    "output" JSONB,
    "terms" JSONB,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "processingAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "costUsd" DOUBLE PRECISION,
    "adminNote" TEXT,
    "handledById" TEXT,
    "renewalNotifiedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OfferPurchase_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OfferFile" (
    "id" TEXT NOT NULL,
    "purchaseId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OfferFile_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OfferPlacement" (
    "id" TEXT NOT NULL,
    "purchaseId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "slot" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "imageUrl" TEXT,
    "linkUrl" TEXT NOT NULL,
    "category" TEXT,
    "region" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
    "reviewNote" TEXT,
    "reviewedById" TEXT,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "impressions" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OfferPlacement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CommercialPartnerChannel" (
    "id" TEXT NOT NULL,
    "skus" TEXT[],
    "partnerName" TEXT NOT NULL,
    "legalName" TEXT NOT NULL,
    "cnpj" TEXT NOT NULL,
    "regulatoryId" TEXT,
    "redirectUrl" TEXT NOT NULL,
    "description" TEXT,
    "disclaimer" TEXT,
    "supportContact" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "contractConfirmedAt" TIMESTAMP(3),
    "contractNote" TEXT,
    "activatedAt" TIMESTAMP(3),
    "activatedById" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CommercialPartnerChannel_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PartnerReferral" (
    "id" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PartnerReferral_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OfferApiKey" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "purchaseId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "lastUsedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OfferApiKey_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OfferApiUsage" (
    "id" TEXT NOT NULL,
    "purchaseId" TEXT NOT NULL,
    "window" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "OfferApiUsage_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LearningContent" (
    "id" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "lessons" JSONB NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LearningContent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LearningProgress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "completed" JSONB NOT NULL,
    "completedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LearningProgress_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PartnerLead" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "unitId" TEXT,
    "name" TEXT NOT NULL,
    "contact" TEXT,
    "stage" TEXT NOT NULL DEFAULT 'NEW',
    "notes" TEXT,
    "valueCents" INTEGER,
    "followUpAt" TIMESTAMP(3),
    "notifiedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PartnerLead_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ScheduledSocialPost" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "postId" TEXT,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScheduledSocialPost_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OfferPurchase_orderItemId_key" ON "OfferPurchase"("orderItemId");
CREATE INDEX "OfferPurchase_userId_status_idx" ON "OfferPurchase"("userId", "status");
CREATE INDEX "OfferPurchase_kind_status_idx" ON "OfferPurchase"("kind", "status");
CREATE INDEX "OfferPurchase_sku_idx" ON "OfferPurchase"("sku");
CREATE INDEX "OfferPurchase_orderId_idx" ON "OfferPurchase"("orderId");
CREATE INDEX "OfferPurchase_planPurchaseId_createdAt_idx" ON "OfferPurchase"("planPurchaseId", "createdAt");
CREATE INDEX "OfferPurchase_endsAt_idx" ON "OfferPurchase"("endsAt");
CREATE INDEX "OfferFile_purchaseId_role_idx" ON "OfferFile"("purchaseId", "role");
CREATE INDEX "OfferPlacement_slot_status_endsAt_idx" ON "OfferPlacement"("slot", "status", "endsAt");
CREATE INDEX "OfferPlacement_userId_idx" ON "OfferPlacement"("userId");
CREATE INDEX "OfferPlacement_purchaseId_idx" ON "OfferPlacement"("purchaseId");
CREATE INDEX "CommercialPartnerChannel_active_idx" ON "CommercialPartnerChannel"("active");
CREATE INDEX "PartnerReferral_channelId_createdAt_idx" ON "PartnerReferral"("channelId", "createdAt");
CREATE INDEX "PartnerReferral_sku_idx" ON "PartnerReferral"("sku");
CREATE UNIQUE INDEX "OfferApiKey_hash_key" ON "OfferApiKey"("hash");
CREATE INDEX "OfferApiKey_userId_idx" ON "OfferApiKey"("userId");
CREATE INDEX "OfferApiKey_purchaseId_idx" ON "OfferApiKey"("purchaseId");
CREATE UNIQUE INDEX "OfferApiUsage_window_key" ON "OfferApiUsage"("window");
CREATE INDEX "OfferApiUsage_purchaseId_idx" ON "OfferApiUsage"("purchaseId");
CREATE INDEX "LearningContent_sku_published_idx" ON "LearningContent"("sku", "published");
CREATE UNIQUE INDEX "LearningProgress_userId_contentId_key" ON "LearningProgress"("userId", "contentId");
CREATE INDEX "PartnerLead_ownerId_stage_idx" ON "PartnerLead"("ownerId", "stage");
CREATE INDEX "PartnerLead_followUpAt_idx" ON "PartnerLead"("followUpAt");
CREATE INDEX "ScheduledSocialPost_status_scheduledAt_idx" ON "ScheduledSocialPost"("status", "scheduledAt");
CREATE INDEX "ScheduledSocialPost_userId_idx" ON "ScheduledSocialPost"("userId");

ALTER TABLE "OfferPurchase" ADD CONSTRAINT "OfferPurchase_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OfferFile" ADD CONSTRAINT "OfferFile_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "OfferPurchase"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OfferPlacement" ADD CONSTRAINT "OfferPlacement_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "OfferPurchase"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PartnerReferral" ADD CONSTRAINT "PartnerReferral_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "CommercialPartnerChannel"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OfferApiKey" ADD CONSTRAINT "OfferApiKey_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "OfferPurchase"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LearningProgress" ADD CONSTRAINT "LearningProgress_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "LearningContent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RLS ligado sem políticas (padrão desde 20261218210000_lockdown_data_api).
ALTER TABLE "OfferPurchase" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OfferFile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OfferPlacement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CommercialPartnerChannel" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PartnerReferral" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OfferApiKey" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OfferApiUsage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LearningContent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LearningProgress" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PartnerLead" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ScheduledSocialPost" ENABLE ROW LEVEL SECURITY;

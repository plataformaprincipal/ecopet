-- ERP 3: fechamento mensal gerencial. Somente aditivo (tabela nova).

-- CreateTable
CREATE TABLE "AccountingPeriodClose" (
    "id" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CLOSED',
    "snapshot" JSONB NOT NULL,
    "snapshotHash" TEXT NOT NULL,
    "closedById" TEXT NOT NULL,
    "closedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,
    "reopenedAt" TIMESTAMP(3),
    "reopenedById" TEXT,
    "reopenReason" TEXT,

    CONSTRAINT "AccountingPeriodClose_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AccountingPeriodClose_period_status_idx" ON "AccountingPeriodClose"("period", "status");

-- Um único fechamento vigente por mês (reaberturas ficam como histórico).
CREATE UNIQUE INDEX "AccountingPeriodClose_one_closed_per_period" ON "AccountingPeriodClose"("period") WHERE "status" = 'CLOSED';

ALTER TABLE "AccountingPeriodClose" ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON TABLE "AccountingPeriodClose" FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE "AccountingPeriodClose" FROM authenticated';
  END IF;
END $$;

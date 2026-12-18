-- ERP 2: contas a pagar/receber com centavos, centro de custo, baixa e estorno por lançamento reverso.
-- Somente aditivo: colunas novas são opcionais, nenhuma linha existente é alterada.

-- AlterTable
ALTER TABLE "Payable" ADD COLUMN     "amountCents" INTEGER,
ADD COLUMN     "attachmentUrl" TEXT,
ADD COLUMN     "category" TEXT,
ADD COLUMN     "competenceDate" TIMESTAMP(3),
ADD COLUMN     "costCenterId" TEXT,
ADD COLUMN     "createdById" TEXT,
ADD COLUMN     "documentRef" TEXT,
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "paymentMethod" TEXT,
ADD COLUMN     "reversalOfId" TEXT,
ADD COLUMN     "reversalReason" TEXT,
ADD COLUMN     "reversedAt" TIMESTAMP(3),
ADD COLUMN     "reversedById" TEXT,
ADD COLUMN     "settledAmountCents" INTEGER,
ADD COLUMN     "settledAt" TIMESTAMP(3),
ADD COLUMN     "settledById" TEXT,
ADD COLUMN     "updatedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Receivable" ADD COLUMN     "amountCents" INTEGER,
ADD COLUMN     "attachmentUrl" TEXT,
ADD COLUMN     "category" TEXT,
ADD COLUMN     "competenceDate" TIMESTAMP(3),
ADD COLUMN     "costCenterId" TEXT,
ADD COLUMN     "createdById" TEXT,
ADD COLUMN     "documentRef" TEXT,
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "paymentMethod" TEXT,
ADD COLUMN     "reversalOfId" TEXT,
ADD COLUMN     "reversalReason" TEXT,
ADD COLUMN     "reversedAt" TIMESTAMP(3),
ADD COLUMN     "reversedById" TEXT,
ADD COLUMN     "settledAmountCents" INTEGER,
ADD COLUMN     "settledAt" TIMESTAMP(3),
ADD COLUMN     "settledById" TEXT,
ADD COLUMN     "updatedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "CostCenter" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "departmentId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CostCenter_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CostCenter_code_key" ON "CostCenter"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Payable_reversalOfId_key" ON "Payable"("reversalOfId");

-- CreateIndex
CREATE INDEX "Payable_status_dueDate_idx" ON "Payable"("status", "dueDate");

-- CreateIndex
CREATE INDEX "Payable_costCenterId_idx" ON "Payable"("costCenterId");

-- CreateIndex
CREATE UNIQUE INDEX "Receivable_reversalOfId_key" ON "Receivable"("reversalOfId");

-- CreateIndex
CREATE INDEX "Receivable_status_dueDate_idx" ON "Receivable"("status", "dueDate");

-- CreateIndex
CREATE INDEX "Receivable_costCenterId_idx" ON "Receivable"("costCenterId");

-- AddForeignKey
ALTER TABLE "Receivable" ADD CONSTRAINT "Receivable_costCenterId_fkey" FOREIGN KEY ("costCenterId") REFERENCES "CostCenter"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Receivable" ADD CONSTRAINT "Receivable_reversalOfId_fkey" FOREIGN KEY ("reversalOfId") REFERENCES "Receivable"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payable" ADD CONSTRAINT "Payable_costCenterId_fkey" FOREIGN KEY ("costCenterId") REFERENCES "CostCenter"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payable" ADD CONSTRAINT "Payable_reversalOfId_fkey" FOREIGN KEY ("reversalOfId") REFERENCES "Payable"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Tabela nova nasce sem RLS; manter o padrão do lockdown (Data API fechada).
ALTER TABLE "CostCenter" ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON TABLE "CostCenter" FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE "CostCenter" FROM authenticated';
  END IF;
END $$;

-- Rollback do ERP 2. Só rodar se nenhuma conta nova tiver sido lançada (verificar antes:
-- SELECT count(*) FROM "Payable" WHERE "amountCents" IS NOT NULL; idem "Receivable"; SELECT count(*) FROM "CostCenter";)
ALTER TABLE "Payable" DROP CONSTRAINT IF EXISTS "Payable_costCenterId_fkey", DROP CONSTRAINT IF EXISTS "Payable_reversalOfId_fkey";
ALTER TABLE "Receivable" DROP CONSTRAINT IF EXISTS "Receivable_costCenterId_fkey", DROP CONSTRAINT IF EXISTS "Receivable_reversalOfId_fkey";
DROP INDEX IF EXISTS "Payable_reversalOfId_key", "Payable_status_dueDate_idx", "Payable_costCenterId_idx",
  "Receivable_reversalOfId_key", "Receivable_status_dueDate_idx", "Receivable_costCenterId_idx";
ALTER TABLE "Payable" DROP COLUMN IF EXISTS "amountCents", DROP COLUMN IF EXISTS "attachmentUrl", DROP COLUMN IF EXISTS "category",
  DROP COLUMN IF EXISTS "competenceDate", DROP COLUMN IF EXISTS "costCenterId", DROP COLUMN IF EXISTS "createdById",
  DROP COLUMN IF EXISTS "documentRef", DROP COLUMN IF EXISTS "notes", DROP COLUMN IF EXISTS "paymentMethod",
  DROP COLUMN IF EXISTS "reversalOfId", DROP COLUMN IF EXISTS "reversalReason", DROP COLUMN IF EXISTS "reversedAt",
  DROP COLUMN IF EXISTS "reversedById", DROP COLUMN IF EXISTS "settledAmountCents", DROP COLUMN IF EXISTS "settledAt",
  DROP COLUMN IF EXISTS "settledById", DROP COLUMN IF EXISTS "updatedAt";
ALTER TABLE "Receivable" DROP COLUMN IF EXISTS "amountCents", DROP COLUMN IF EXISTS "attachmentUrl", DROP COLUMN IF EXISTS "category",
  DROP COLUMN IF EXISTS "competenceDate", DROP COLUMN IF EXISTS "costCenterId", DROP COLUMN IF EXISTS "createdById",
  DROP COLUMN IF EXISTS "documentRef", DROP COLUMN IF EXISTS "notes", DROP COLUMN IF EXISTS "paymentMethod",
  DROP COLUMN IF EXISTS "reversalOfId", DROP COLUMN IF EXISTS "reversalReason", DROP COLUMN IF EXISTS "reversedAt",
  DROP COLUMN IF EXISTS "reversedById", DROP COLUMN IF EXISTS "settledAmountCents", DROP COLUMN IF EXISTS "settledAt",
  DROP COLUMN IF EXISTS "settledById", DROP COLUMN IF EXISTS "updatedAt";
DROP TABLE IF EXISTS "CostCenter";
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261219000000_erp_ap_ar';

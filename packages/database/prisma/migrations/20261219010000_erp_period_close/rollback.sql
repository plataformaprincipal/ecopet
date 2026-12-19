-- Rollback ERP 3 (só se nenhum fechamento real existir: SELECT count(*) FROM "AccountingPeriodClose";)
DROP TABLE IF EXISTS "AccountingPeriodClose";
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261219010000_erp_period_close';

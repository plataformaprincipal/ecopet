-- Rollback ERP 5. Devolve o acesso legado completo a todos os ADMIN.
DROP TABLE IF EXISTS "AdminStaffAccess";
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261219020000_erp_staff_access';

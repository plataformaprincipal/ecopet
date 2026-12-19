-- Rollback: remove a tabela de convites (perde só convites; nenhum outro dado).
DROP TABLE IF EXISTS "AdminInvite";
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261219030000_admin_invites';

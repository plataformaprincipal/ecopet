-- Verificação pós-aplicação (todas as linhas devem retornar 0 / "permission denied").
SELECT count(*) AS tabelas_sem_rls FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public' AND c.relkind IN ('r','p') AND NOT c.relrowsecurity;
SELECT count(*) AS grants_anon_authenticated FROM information_schema.role_table_grants
 WHERE table_schema = 'public' AND grantee IN ('anon','authenticated');
-- BEGIN READ ONLY; SET LOCAL ROLE anon; SELECT count(*) FROM "User"; ROLLBACK;  -- deve falhar

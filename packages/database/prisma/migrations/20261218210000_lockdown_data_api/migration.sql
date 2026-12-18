-- Fecha o acesso direto pela Data API do Supabase (PostgREST/GraphQL) às tabelas do schema public.
--
-- Achado (18/dez/2026, auditoria): os papéis `anon` e `authenticated` tinham
-- SELECT/INSERT/UPDATE/DELETE/TRUNCATE em todas as tabelas de public, e 266 delas
-- estavam sem RLS. Com a chave anon (pública por natureza) era possível ler e apagar
-- User, VerificationCode, LoginLog, AIMessage, LedgerAccount etc.
--
-- O app não usa a Data API: todo acesso passa pelo Prisma, conectado como `postgres`
-- (dono das tabelas, BYPASSRLS). O Storage usa `service_role` (BYPASSRLS). Por isso:
--   1. revogamos tudo de anon/authenticated em tabelas, sequências e funções de public;
--   2. revogamos os privilégios padrão para tabelas futuras;
--   3. ligamos RLS (sem políticas = nega tudo) em todas as tabelas de public, como
--      segunda barreira caso algum grant volte.
-- Não altera nem apaga dados. Rollback: rollback.sql nesta pasta.
-- Em Postgres sem os papéis do Supabase (CI/local) os passos 1 e 2 são ignorados.

DO $$
DECLARE
  r record;
  has_anon boolean := EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon');
  has_auth boolean := EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated');
BEGIN
  IF has_anon THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon';
    EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon';
    EXECUTE 'REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon';
  END IF;
  IF has_auth THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated';
    EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM authenticated';
    EXECUTE 'REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM authenticated';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM authenticated';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM authenticated';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM authenticated';
  END IF;

  FOR r IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND NOT c.relrowsecurity
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.relname);
  END LOOP;
END
$$;

-- Rollback manual de 20261218210000_lockdown_data_api (NÃO é aplicado pelo Prisma).
-- Restaura exatamente o estado anterior: grants totais para anon/authenticated e RLS
-- desligado nas tabelas que estavam sem RLS. As 3 tabelas Monetization* já tinham RLS
-- antes e continuam com RLS. Só rode se a Data API precisar voltar a ser usada.
DO $$
DECLARE r record;
BEGIN
  EXECUTE 'GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated';
  EXECUTE 'GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated';
  EXECUTE 'GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated';
  EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated';
  EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated';
  EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated';
  FOR r IN
    SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND c.relrowsecurity
      AND c.relname NOT IN ('MonetizationSku', 'MonetizationSkuEvent', 'MonetizationTestRun')
  LOOP
    EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY', r.relname);
  END LOOP;
END
$$;

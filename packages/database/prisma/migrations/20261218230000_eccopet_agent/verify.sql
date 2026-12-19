-- Esperado: 6 linhas com relrowsecurity = true e nenhum grant para anon/authenticated.
SELECT relname, relrowsecurity FROM pg_class WHERE relname IN ('AgentRun','AgentStep','AgentDeliverable','AgentCreditEntry','AgentMcpServer','AgentSetting') ORDER BY relname;
SELECT grantee, table_name, privilege_type FROM information_schema.role_table_grants
 WHERE table_name LIKE 'Agent%' AND grantee IN ('anon','authenticated');

SELECT relname, relrowsecurity FROM pg_class WHERE relname = 'AccountingPeriodClose';
SELECT count(*) AS anon_grants FROM information_schema.role_table_grants WHERE table_name = 'AccountingPeriodClose' AND grantee IN ('anon','authenticated');

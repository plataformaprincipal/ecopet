SELECT table_name, count(*) AS new_cols FROM information_schema.columns
 WHERE table_schema='public' AND table_name IN ('Payable','Receivable') AND column_name IN ('amountCents','reversalOfId','costCenterId','settledAt')
 GROUP BY table_name;
SELECT relname, relrowsecurity FROM pg_class WHERE relname='CostCenter';
SELECT count(*) AS anon_grants FROM information_schema.role_table_grants WHERE table_name='CostCenter' AND grantee IN ('anon','authenticated');

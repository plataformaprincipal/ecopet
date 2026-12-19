SELECT relname, relrowsecurity FROM pg_class WHERE relname = 'AdminStaffAccess';
SELECT count(*) AS anon_grants FROM information_schema.role_table_grants WHERE table_name = 'AdminStaffAccess' AND grantee IN ('anon','authenticated');

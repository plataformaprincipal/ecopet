-- Desfaz 20261218230000_eccopet_agent (apaga dados do agente).
DROP TABLE IF EXISTS "AgentStep";
DROP TABLE IF EXISTS "AgentDeliverable";
DROP TABLE IF EXISTS "AgentCreditEntry";
DROP TABLE IF EXISTS "AgentRun";
DROP TABLE IF EXISTS "AgentMcpServer";
DROP TABLE IF EXISTS "AgentSetting";
DROP TYPE IF EXISTS "AgentStepStatus";
DROP TYPE IF EXISTS "AgentStepKind";
DROP TYPE IF EXISTS "AgentRunStatus";
DROP TYPE IF EXISTS "AgentScope";
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261218230000_eccopet_agent';

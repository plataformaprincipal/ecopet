import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_AGENT_SETTINGS,
  budgetExceeded,
  canUseCorporateAgent,
  canUseUserAgent,
  chargeForRun,
  isSafeMcpUrl,
  maxRunCredits,
  mcpToolName,
  monthKeySaoPaulo,
  normalizeAgentSettings,
  redactForLog,
  ENV_VAR_RE,
} from "./policy";

test("normaliza a governança dentro de limites seguros", () => {
  const s = normalizeAgentSettings({ maxStepsPerRun: 999, creditsPerRun: -5, departments: ["FINANCE", "HACK"], enabled: "sim" });
  assert.equal(s.maxStepsPerRun, 12);
  assert.equal(s.creditsPerRun, 0);
  assert.deepEqual(s.departments, ["FINANCE"]);
  assert.equal(s.enabled, true, "valor não booleano cai no padrão");
  assert.deepEqual(normalizeAgentSettings(null), DEFAULT_AGENT_SETTINGS);
});

test("agente corporativo só para ADMIN; pessoal para qualquer logado", () => {
  assert.equal(canUseCorporateAgent("ADMIN"), true);
  for (const r of ["CLIENT", "TUTOR", "PARTNER", "ONG", "GESTOR"]) assert.equal(canUseCorporateAgent(r), false);
  assert.equal(canUseUserAgent("CLIENT"), true);
  assert.equal(canUseUserAgent(null), false);
});

test("cobrança nunca passa da reserva e falha sem resultado não cobra", () => {
  const s = { ...DEFAULT_AGENT_SETTINGS, creditsPerRun: 1, creditsPerTool: 1, creditsPerDeliverable: 2, maxStepsPerRun: 6 };
  assert.equal(maxRunCredits(s), 13);
  assert.equal(chargeForRun(s, { toolsExecuted: 2, deliverables: 1, failed: false }, 13), 5);
  assert.equal(chargeForRun(s, { toolsExecuted: 20, deliverables: 5, failed: false }, 13), 13);
  assert.equal(chargeForRun(s, { toolsExecuted: 0, deliverables: 0, failed: true }, 13), 0);
  assert.equal(chargeForRun(s, { toolsExecuted: 1, deliverables: 0, failed: true }, 13), 2, "falha depois de trabalho real cobra o que foi feito");
});

test("orçamento zero bloqueia; abaixo do teto libera", () => {
  assert.equal(budgetExceeded(0, 0), true);
  assert.equal(budgetExceeded(9.99, 10), false);
  assert.equal(budgetExceeded(10, 10), true);
});

test("URLs MCP: só https pública (sem SSRF)", () => {
  assert.equal(isSafeMcpUrl("https://mcp.example.com/mcp"), true);
  for (const u of [
    "http://mcp.example.com",
    "https://localhost/mcp",
    "https://127.0.0.1/mcp",
    "https://10.0.0.5/mcp",
    "https://192.168.1.1/mcp",
    "https://169.254.169.254/latest",
    "https://[::1]/mcp",
    "https://user:pass@mcp.example.com",
    "https://db.internal/mcp",
    "nao-e-url",
  ]) {
    assert.equal(isSafeMcpUrl(u), false, u);
  }
});

test("token MCP só de variável AGENT_MCP_* (não lê DATABASE_URL etc.)", () => {
  assert.equal(ENV_VAR_RE.test("AGENT_MCP_GITHUB_TOKEN"), true);
  assert.equal(ENV_VAR_RE.test("DATABASE_URL"), false);
  assert.equal(ENV_VAR_RE.test("OPENAI_API_KEY"), false);
});

test("nome de ferramenta MCP é seguro e curto", () => {
  assert.equal(mcpToolName("my-crm", "list.deals"), "mcp__my_crm__list_deals");
  assert.ok(mcpToolName("a".repeat(30), "b".repeat(80)).length <= 64);
});

test("redação remove segredos e dados pessoais dos logs", () => {
  const out = redactForLog({ query: "ração", apiKey: "sk-123", nested: { password: "x", cpf: "1" } }) as Record<string, unknown>;
  assert.equal(out.query, "ração");
  assert.equal(out.apiKey, "[redacted]");
  assert.deepEqual(out.nested, { password: "[redacted]", cpf: "[redacted]" });
});

test("mês de referência no fuso de São Paulo", () => {
  // 01/01 02:00 UTC ainda é 31/12 em São Paulo
  assert.equal(monthKeySaoPaulo(new Date("2027-01-01T02:00:00Z")), "2026-12");
  assert.equal(monthKeySaoPaulo(new Date("2027-01-01T04:00:00Z")), "2027-01");
});

test("pacotes de créditos da tabela comercial entregam a quantidade anunciada", async () => {
  const { creditsForOffer } = await import("./credit-packs");
  assert.equal(creditsForOffer("CRD-01"), 10);
  assert.equal(creditsForOffer("CRD-07"), 1000);
  assert.equal(creditsForOffer("CRD-09"), 5000);
  assert.equal(creditsForOffer("SUB-12"), null, "assinatura não é pacote de créditos");
  assert.equal(creditsForOffer("XYZ"), null);
});

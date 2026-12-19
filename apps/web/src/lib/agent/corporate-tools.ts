import "server-only";
import { OrderStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AI_CONFIG } from "@/lib/ai/ai-config";
import { checkStuckPayments } from "@/lib/alerts/stuck-payments";
import { notifyOwner } from "@/lib/alerts/owner-alerts";
import { listSkuStates } from "@/lib/monetization/registry";
import type { AgentDepartment } from "./policy";
import type { AgentToolDef } from "./types";

const PAID: OrderStatus[] = [
  OrderStatus.PAID,
  OrderStatus.PROCESSING,
  OrderStatus.SHIPPED,
  OrderStatus.OUT_FOR_DELIVERY,
  OrderStatus.DELIVERED,
  OrderStatus.COMPLETED,
  OrderStatus.PICKED_UP,
];

const r2 = (n: number | null | undefined) => Math.round((n ?? 0) * 100) / 100;

function daysParam(p: Record<string, unknown>, def = 30) {
  const n = Number(p.days);
  return Number.isFinite(n) ? Math.min(365, Math.max(1, Math.round(n))) : def;
}

function monthRange(raw: unknown): { start: Date; end: Date; label: string } {
  const m = typeof raw === "string" && /^\d{4}-\d{2}$/.test(raw) ? raw : null;
  const now = new Date();
  const y = m ? Number(m.slice(0, 4)) : now.getUTCFullYear();
  const mo = m ? Number(m.slice(5, 7)) - 1 : now.getUTCMonth();
  // Meia-noite de São Paulo (UTC-3) no 1º dia do mês
  const start = new Date(Date.UTC(y, mo, 1, 3));
  const end = new Date(Date.UTC(y, mo + 1, 1, 3));
  return { start, end, label: `${y}-${String(mo + 1).padStart(2, "0")}` };
}

function dept(...d: AgentDepartment[]) {
  return d;
}

/** Ferramentas do agente corporativo (/admin/agent). Leitura, exceto onde marcado. */
export const CORPORATE_TOOLS: AgentToolDef[] = [
  {
    name: "finance_revenue_summary",
    description: "Financeiro: receita aprovada, pedidos pagos, taxa da plataforma e estornos nos últimos N dias.",
    scope: "CORPORATE",
    departments: dept("FINANCE", "ACCOUNTING", "COMMERCIAL"),
    sensitive: false,
    parameters: { type: "object", properties: { days: { type: "number", description: "Janela em dias (1-365), padrão 30" } } },
    async execute(_ctx, p) {
      const days = daysParam(p);
      const since = new Date(Date.now() - days * 86_400_000);
      const [payments, orders, refunds] = await Promise.all([
        prisma.payment.aggregate({ where: { status: "APPROVED", approvedAt: { gte: since } }, _sum: { amount: true, refundedAmount: true }, _count: true }),
        prisma.order.aggregate({ where: { status: { in: PAID }, createdAt: { gte: since } }, _sum: { total: true, platformFeeAmount: true, partnerAmount: true }, _count: true }),
        prisma.refund.aggregate({ where: { createdAt: { gte: since } }, _sum: { amount: true }, _count: true }),
      ]);
      return {
        windowDays: days,
        approvedPayments: { count: payments._count, amountBRL: r2(payments._sum.amount), refundedBRL: r2(payments._sum.refundedAmount) },
        paidOrders: { count: orders._count, totalBRL: r2(orders._sum.total), platformFeeBRL: r2(orders._sum.platformFeeAmount), partnerAmountBRL: r2(orders._sum.partnerAmount) },
        refunds: { count: refunds._count, amountBRL: r2(refunds._sum.amount) },
      };
    },
  },
  {
    name: "finance_partner_payouts",
    description: "Financeiro: repasses a parceiros por status (pendente, aprovado, pago...). Repasses são manuais pelo Admin.",
    scope: "CORPORATE",
    departments: dept("FINANCE", "ACCOUNTING"),
    sensitive: false,
    parameters: { type: "object", properties: {} },
    async execute() {
      const rows = await prisma.partnerPayout.groupBy({ by: ["status"], _sum: { amountCents: true }, _count: true });
      return rows.map((r) => ({ status: r.status, count: r._count, amountBRL: r2((r._sum.amountCents ?? 0) / 100) }));
    },
  },
  {
    name: "accounting_monthly_close",
    description: "Contábil: fechamento do mês (bruto, taxa da plataforma, valor de parceiros, taxa de gateway, impostos estimados, estornos).",
    scope: "CORPORATE",
    departments: dept("ACCOUNTING", "FINANCE"),
    sensitive: false,
    parameters: { type: "object", properties: { month: { type: "string", description: "Mês no formato AAAA-MM (padrão: mês atual)" } } },
    async execute(_ctx, p) {
      const { start, end, label } = monthRange(p.month);
      const [orders, refunds] = await Promise.all([
        prisma.order.aggregate({
          where: { status: { in: PAID }, createdAt: { gte: start, lt: end } },
          _sum: { grossAmount: true, total: true, platformFeeAmount: true, partnerAmount: true, gatewayFeeEstimated: true, taxEstimate: true, discount: true, shippingCost: true },
          _count: true,
        }),
        prisma.refund.aggregate({ where: { createdAt: { gte: start, lt: end } }, _sum: { amount: true }, _count: true }),
      ]);
      const s = orders._sum;
      return {
        month: label,
        paidOrders: orders._count,
        grossBRL: r2(s.grossAmount || s.total),
        totalBRL: r2(s.total),
        discountsBRL: r2(s.discount),
        shippingBRL: r2(s.shippingCost),
        platformFeeBRL: r2(s.platformFeeAmount),
        partnerAmountBRL: r2(s.partnerAmount),
        gatewayFeeEstimatedBRL: r2(s.gatewayFeeEstimated),
        taxEstimateBRL: r2(s.taxEstimate),
        refunds: { count: refunds._count, amountBRL: r2(refunds._sum.amount) },
        note: "Valores gerenciais do sistema; a apuração fiscal oficial é do contador.",
      };
    },
  },
  {
    name: "commercial_partner_pipeline",
    description: "Comercial: parceiros por status de verificação e os últimos cadastros aguardando aprovação.",
    scope: "CORPORATE",
    departments: dept("COMMERCIAL", "OPERATIONS"),
    sensitive: false,
    parameters: { type: "object", properties: {} },
    async execute() {
      const [byStatus, pending] = await Promise.all([
        prisma.partnerProfile.groupBy({ by: ["verificationStatus"], _count: true }),
        prisma.partnerProfile.findMany({
          where: { verificationStatus: "PENDING" },
          select: { id: true, businessName: true, createdAt: true },
          orderBy: { createdAt: "desc" },
          take: 10,
        }),
      ]);
      return {
        byStatus: byStatus.map((r) => ({ status: r.verificationStatus, count: r._count })),
        pending: pending.map((p) => ({ id: p.id, businessName: p.businessName, createdAt: p.createdAt.toISOString() })),
      };
    },
  },
  {
    name: "commercial_top_sellers",
    description: "Comercial: parceiros com mais vendas pagas nos últimos N dias.",
    scope: "CORPORATE",
    departments: dept("COMMERCIAL", "FINANCE"),
    sensitive: false,
    parameters: { type: "object", properties: { days: { type: "number", description: "Janela em dias, padrão 30" } } },
    async execute(_ctx, p) {
      const since = new Date(Date.now() - daysParam(p) * 86_400_000);
      const rows = await prisma.order.groupBy({
        by: ["partnerId"],
        where: { status: { in: PAID }, createdAt: { gte: since }, partnerId: { not: null } },
        _sum: { total: true },
        _count: true,
        orderBy: { _sum: { total: "desc" } },
        take: 10,
      });
      const users = await prisma.user.findMany({
        where: { id: { in: rows.map((r) => r.partnerId!).filter(Boolean) } },
        select: { id: true, name: true },
      });
      const name = new Map(users.map((u) => [u.id, u.name]));
      return rows.map((r) => ({ partner: name.get(r.partnerId!) ?? r.partnerId, orders: r._count, totalBRL: r2(r._sum.total) }));
    },
  },
  {
    name: "monetization_status",
    description: "Comercial/Financeiro: quantas ofertas estão em cada etapa de homologação (só ACTIVE é vendável).",
    scope: "CORPORATE",
    departments: dept("COMMERCIAL", "FINANCE", "IT"),
    sensitive: false,
    parameters: { type: "object", properties: {} },
    async execute() {
      const { rows } = await listSkuStates();
      const counts: Record<string, number> = {};
      for (const r of rows) counts[r.lifecycle] = (counts[r.lifecycle] ?? 0) + 1;
      return { total: rows.length, byLifecycle: counts, sellable: counts.ACTIVE ?? 0 };
    },
  },
  {
    name: "it_platform_health",
    description: "TI: saúde da plataforma (IA configurada, integrações presentes, erros de ferramentas e eventos de segurança em 24h, custo de IA no mês).",
    scope: "CORPORATE",
    departments: dept("IT", "OPERATIONS"),
    sensitive: false,
    parameters: { type: "object", properties: {} },
    async execute() {
      const since = new Date(Date.now() - 86_400_000);
      const monthStart = new Date();
      monthStart.setUTCDate(1);
      monthStart.setUTCHours(3, 0, 0, 0);
      const [toolErrors, securityEvents, aiCost] = await Promise.all([
        prisma.aIToolExecution.count({ where: { success: false, createdAt: { gte: since } } }),
        prisma.aISecurityEvent.count({ where: { createdAt: { gte: since } } }),
        prisma.aIUsage.aggregate({ where: { createdAt: { gte: monthStart } }, _sum: { estimatedCost: true }, _count: true }),
      ]);
      const has = (k: string) => Boolean(process.env[k]?.trim());
      return {
        ai: { configured: AI_CONFIG.isConfigured, model: process.env.OPENAI_MODEL ?? null },
        integrations: {
          mercadoPago: has("MERCADO_PAGO_ACCESS_TOKEN") || has("MP_ACCESS_TOKEN"),
          resend: has("RESEND_API_KEY"),
          firebase: has("FIREBASE_PROJECT_ID") || has("NEXT_PUBLIC_FIREBASE_PROJECT_ID"),
          cloudinary: has("CLOUDINARY_CLOUD_NAME") || has("CLOUDINARY_URL"),
          cron: has("CRON_SECRET"),
          ownerAlerts: has("OWNER_ALERT_EMAIL") || has("TELEGRAM_BOT_TOKEN"),
        },
        last24h: { aiToolErrors: toolErrors, aiSecurityEvents: securityEvents },
        aiMonth: { requests: aiCost._count, estimatedCostUSD: r2(aiCost._sum.estimatedCost) },
      };
    },
  },
  {
    name: "operations_queue",
    description: "Operações: fila de pedidos por status, chamados de suporte abertos por prioridade e pagamentos travados.",
    scope: "CORPORATE",
    departments: dept("OPERATIONS", "IT", "FINANCE"),
    sensitive: false,
    parameters: { type: "object", properties: {} },
    async execute() {
      const [orders, tickets, stuck] = await Promise.all([
        prisma.order.groupBy({
          by: ["status"],
          where: { status: { in: [OrderStatus.PENDING, OrderStatus.PENDING_CONFIRMATION, OrderStatus.CONFIRMED, OrderStatus.PAID, OrderStatus.PREPARING, OrderStatus.PROCESSING, OrderStatus.READY_PICKUP, OrderStatus.SHIPPED] } },
          _count: true,
        }),
        prisma.supportTicket.groupBy({ by: ["priority"], where: { status: { in: ["OPEN", "IN_PROGRESS", "WAITING"] } }, _count: true }),
        checkStuckPayments().catch(() => null),
      ]);
      return {
        ordersByStatus: orders.map((o) => ({ status: o.status, count: o._count })),
        openTicketsByPriority: tickets.map((t) => ({ priority: t.priority, count: t._count })),
        stuckPayments: stuck ? { processing: stuck.processing.length, approvedNotPaid: stuck.approvedNotPaid.length } : null,
      };
    },
  },
  {
    name: "notify_owner_team",
    description: "Envia um alerta à equipe/dono (e-mail e Telegram configurados). Ação externa: exige autorização.",
    scope: "CORPORATE",
    departments: dept("FINANCE", "COMMERCIAL", "ACCOUNTING", "IT", "OPERATIONS"),
    sensitive: true,
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "Título curto" },
        message: { type: "string", description: "Mensagem" },
        severity: { type: "string", enum: ["P0", "P1", "P2"], description: "Gravidade" },
      },
      required: ["title", "message"],
    },
    async execute(ctx, p) {
      const title = String(p.title ?? "").slice(0, 120);
      const message = String(p.message ?? "").slice(0, 2000);
      if (!title || !message) return { ok: false, error: "Título e mensagem são obrigatórios." };
      const severity = p.severity === "P0" || p.severity === "P1" ? p.severity : "P2";
      const res = await notifyOwner({ severity, title: `[Agent] ${title}`, message, dedupeKey: `agent:${ctx.runId}:${title}`, actionPath: "/admin/agent" });
      return res;
    },
  },
];

import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { agentCreditBalance, grantAgentCredits } from "@/lib/agent/credits";
import { writeAiAuditLog } from "@/lib/ai/ai-audit";

export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().email().max(200),
  amount: z.number().int().min(1).max(100_000),
  note: z.string().trim().min(5).max(300),
  requestId: z.string().min(8).max(80),
});

/** Concessão manual de créditos pelo Admin (cortesia, suporte, ajuste). Idempotente por requestId. */
export async function POST(request: Request) {
  const { user, error } = await requireAdmin({ path: "/api/admin/agent/credits" });
  if (error || !user) return error!;
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return apiFailure("VALIDATION", parsed.error.errors[0]?.message ?? "Dados inválidos", 400);
  const target = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() }, select: { id: true } });
  if (!target) return apiFailure("NOT_FOUND", "Usuário não encontrado.", 404);
  const created = await grantAgentCredits({
    userId: target.id,
    amount: parsed.data.amount,
    kind: "GRANT_ADMIN",
    reference: `admin:${parsed.data.requestId}`,
    note: parsed.data.note,
    actorId: user.id,
  });
  await writeAiAuditLog({
    userId: user.id,
    role: user.role,
    module: "agent",
    action: "credits:grant",
    entityType: "User",
    entityId: target.id,
    decision: "EXECUTED",
    metadata: { amount: parsed.data.amount, note: parsed.data.note, duplicate: !created },
  });
  return apiSuccess({ created, balance: await agentCreditBalance(target.id) });
}

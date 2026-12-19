import { apiSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { getAgentSettings } from "@/lib/agent/settings";
import { agentCreditBalance, ensureMonthlyAgentCredits } from "@/lib/agent/credits";
import { agentOffersWithGate } from "@/lib/agent/offers";
import { canUseCorporateAgent, maxRunCredits } from "@/lib/agent/policy";
import { agentErrorResponse } from "@/lib/agent/http";

export const dynamic = "force-dynamic";

/** Estado do agente para a tela: governança pública, saldo, ofertas e histórico. */
export async function GET(request: Request) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;
  const scope = new URL(request.url).searchParams.get("scope") === "CORPORATE" ? "CORPORATE" : "USER";
  if (scope === "CORPORATE" && !canUseCorporateAgent(user.role)) {
    return Response.json({ success: false, error: { code: "FORBIDDEN", message: "Sem permissão." } }, { status: 403 });
  }
  try {
    const settings = await getAgentSettings();
    if (scope === "USER" && settings.enabled && settings.userAgentEnabled) {
      await ensureMonthlyAgentCredits(user.id, settings).catch(() => undefined);
    }
    const [balance, runs, offers] = await Promise.all([
      scope === "USER" ? agentCreditBalance(user.id) : Promise.resolve(null),
      prisma.agentRun.findMany({
        where: { userId: user.id, scope },
        orderBy: { createdAt: "desc" },
        take: 30,
        select: { id: true, title: true, status: true, department: true, inputMode: true, creditsCharged: true, createdAt: true },
      }),
      scope === "USER" ? agentOffersWithGate() : Promise.resolve([]),
    ]);
    return apiSuccess({
      scope,
      enabled: settings.enabled && (scope === "USER" ? settings.userAgentEnabled : settings.corporateAgentEnabled),
      voiceEnabled: settings.voiceEnabled,
      departments: settings.departments,
      pricing: {
        creditsPerRun: settings.creditsPerRun,
        creditsPerTool: settings.creditsPerTool,
        creditsPerDeliverable: settings.creditsPerDeliverable,
        maxRunCredits: maxRunCredits(settings),
        freeMonthlyCredits: settings.freeMonthlyCredits,
        planMonthlyCredits: settings.planMonthlyCredits,
      },
      balance,
      offers,
      runs: runs.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
    });
  } catch (e) {
    return agentErrorResponse(e);
  }
}

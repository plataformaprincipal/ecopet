import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { checkDistributedRateLimit, clientIp } from "@/lib/rate-limit";
import { requireTurnstile, TURNSTILE_ACTIONS } from "@/lib/turnstile/server";
import { findCity } from "@/lib/geo/br-locations";
import { writeAuditLog } from "@/lib/audit-log";
import { notifyOwner } from "@/lib/alerts/owner-alerts";

const schema = z.object({
  uf: z.string().trim().length(2),
  city: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254),
  profile: z.enum(["tutor", "parceiro", "ong"]),
  consent: z.literal(true),
  turnstileToken: z.string().optional().nullable(),
});

/**
 * POST /api/public/city-interest
 * "Avise-me quando chegar na minha cidade": registra o interesse (auditoria) e avisa o dono.
 * O e-mail só é usado para avisar sobre a chegada da EccoPet nessa cidade (consentimento explícito).
 */
export async function POST(request: Request) {
  try {
    const ip = clientIp(request);
    if (!(await checkDistributedRateLimit(`city-interest:${ip}`, 6, 60 * 60 * 1000))) {
      return apiFailure("RATE_LIMIT", "Muitas tentativas. Aguarde antes de tentar novamente.", 429);
    }
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return apiFailure("VALIDATION", "Dados inválidos", 400);

    const match = findCity(parsed.data.uf, parsed.data.city);
    if (!match) return apiFailure("VALIDATION", "Cidade não encontrada", 400);

    const turnstileError = await requireTurnstile({
      token: parsed.data.turnstileToken,
      expectedAction: TURNSTILE_ACTIONS.CITY_INTEREST,
      request,
      remoteIp: ip,
      flow: "city_interest",
    });
    if (turnstileError) return turnstileError;

    const { email, profile } = parsed.data;
    const label = `${match.city}/${match.state.uf}`;
    await writeAuditLog({
      action: "CREATE",
      module: "growth.city_interest",
      resource: "CityInterest",
      resourceId: `${match.state.uf}:${parsed.data.city}`,
      observation: `Interesse ${profile} em ${label}`,
      metadata: { email, profile, uf: match.state.uf, city: match.city, consentAt: new Date().toISOString() },
    });

    if (profile !== "tutor") {
      await notifyOwner({
        severity: "P2",
        title: `Novo interesse de ${profile === "ong" ? "ONG" : "parceiro"} em ${label}`,
        message: `${email} quer entrar na EccoPet em ${label}. Responda para fechar o cadastro.`,
        dedupeKey: `city-interest:${profile}:${email}`,
        actionPath: "/admin",
      }).catch(() => null);
    }

    return apiSuccess({ ok: true });
  } catch {
    return apiFailure("UNEXPECTED", "Não foi possível registrar. Tente novamente.", 500);
  }
}

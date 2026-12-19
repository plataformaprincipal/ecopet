import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth/guards";
import { getCurrentUser } from "@/lib/auth";
import { ApArError } from "@/lib/finance/ap-ar-errors";
import { acceptAdminInvite, lookupInvite } from "@/lib/admin/security/invites";
import { normalizeEmail } from "@/lib/admin/security/policy";
import { checkDistributedRateLimit, clientIpForRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

function mask(email: string) {
  const [name, domain] = email.split("@");
  return domain ? `${name.slice(0, 2)}***@${domain}` : "***";
}

/** GET ?token=: estado do convite (e-mail mascarado). Público, com limite por IP. */
export async function GET(req: Request) {
  const ip = clientIpForRateLimit(req);
  if (!(await checkDistributedRateLimit(`admin-invite:lookup:${ip}`, 30, 15 * 60 * 1000))) return apiFailure("RATE_LIMIT", "RATE_LIMIT", 429);
  const token = new URL(req.url).searchParams.get("token") ?? "";
  const inv = await lookupInvite(token);
  if (!inv) return apiFailure("INVITE_NOT_FOUND", "INVITE_NOT_FOUND", 404);
  const me = await getCurrentUser();
  return apiSuccess({
    status: inv.status,
    profile: inv.profile,
    email: mask(inv.email),
    expiresAt: inv.expiresAt,
    loggedIn: Boolean(me),
    emailMatches: me ? normalizeEmail(me.email) === inv.email : false,
  });
}

const Body = z.object({ token: z.string().min(20).max(200) });

/** POST: aceita o convite com a conta logada (mesmo e-mail do convite). */
export async function POST(req: Request) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiFailure("INVALID", "INVALID", 400);
  try {
    return apiSuccess(await acceptAdminInvite(parsed.data.token, user.id));
  } catch (e) {
    if (e instanceof ApArError) return apiFailure(e.code, e.code, e.status);
    throw e;
  }
}

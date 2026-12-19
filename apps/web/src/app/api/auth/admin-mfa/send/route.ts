import { UserRole } from "@prisma/client";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireRole } from "@/lib/auth/guards";
import { sendAdminMfaCodeDetailed } from "@/lib/admin/security/mfa";
import { logMailError } from "@/lib/mail/sender";

export const dynamic = "force-dynamic";

/** Envia (automaticamente, ao abrir a tela) o código do Admin para o e-mail da conta. */
export async function POST(req: Request) {
  const { user, error } = await requireRole(UserRole.ADMIN);
  if (error || !user) return error!;
  const body = (await req.json().catch(() => ({}))) as { resend?: boolean };
  try {
    const { result, testCode } = await sendAdminMfaCodeDetailed(user.id, { force: body?.resend === true });
    if (result === "NOT_AUTHORIZED") return apiFailure("ADMIN_NOT_AUTHORIZED", "ADMIN_NOT_AUTHORIZED", 403);
    if (result === "RATE_LIMIT") return apiFailure("RATE_LIMIT", "RATE_LIMIT", 429);
    return apiSuccess({ status: result, email: maskEmail(user.email), ...(testCode ? { devCode: testCode } : {}) });
  } catch (e) {
    logMailError("admin-mfa:send", e);
    return apiFailure("MAIL_FAILED", "MAIL_FAILED", 502);
  }
}

function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  if (!domain) return "***";
  return `${name.slice(0, 2)}***@${domain}`;
}

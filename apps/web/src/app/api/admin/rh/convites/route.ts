import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { ApArError } from "@/lib/finance/ap-ar-errors";
import { effectiveFor, requireAdminPermission } from "@/lib/admin/erp/access";
import { createAdminInvite, listAdminInvites } from "@/lib/admin/security/invites";
import { logMailError } from "@/lib/mail/sender";

export const dynamic = "force-dynamic";

export async function GET() {
  const { error } = await requireAdminPermission("rh", "view", "/api/admin/rh/convites");
  if (error) return error;
  return apiSuccess({ invites: await listAdminInvites() });
}

const Body = z.object({ email: z.string().trim().email().max(200), profile: z.string().min(2).max(40) });

/** POST: convida um e-mail para a equipe do Admin (rh.create). Só superadmin concede SUPER_ADMIN/ADMIN_FULL. */
export async function POST(req: Request) {
  const { user, error } = await requireAdminPermission("rh", "create", "/api/admin/rh/convites");
  if (error || !user) return error!;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiFailure("INVALID_EMAIL", "INVALID_EMAIL", 400);
  try {
    const eff = await effectiveFor(user.id);
    const row = await createAdminInvite(parsed.data, { id: user.id, profile: eff.profile });
    return apiSuccess({ invite: { id: row.id, email: row.email, profile: row.profile, expiresAt: row.expiresAt } });
  } catch (e) {
    if (e instanceof ApArError) return apiFailure(e.code, e.code, e.status);
    logMailError("admin-invite:create", e);
    return apiFailure("MAIL_FAILED", "MAIL_FAILED", 502);
  }
}

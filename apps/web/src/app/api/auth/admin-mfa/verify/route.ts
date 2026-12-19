import { UserRole } from "@prisma/client";
import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireRole } from "@/lib/auth/guards";
import { verifyAdminMfaCode } from "@/lib/admin/security/mfa";

export const dynamic = "force-dynamic";
const Body = z.object({ code: z.string().trim().min(6).max(6) });

export async function POST(req: Request) {
  const { user, error } = await requireRole(UserRole.ADMIN);
  if (error || !user) return error!;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiFailure("INVALID", "INVALID", 400);
  const result = await verifyAdminMfaCode(user.id, parsed.data.code);
  if (result === "OK") return apiSuccess({ ok: true });
  const status = result === "NOT_AUTHORIZED" ? 403 : result === "RATE_LIMIT" ? 429 : 400;
  return apiFailure(result, result, status);
}

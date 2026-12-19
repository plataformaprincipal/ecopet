/** Verificação do cookie da verificação em duas etapas do Admin no Edge (sem Prisma). */
import { jwtVerify } from "jose/jwt/verify";
import { resolveAuthSecret } from "@/lib/auth-secret";

export async function edgeHasAdminMfa(cookieValue: string | undefined, userId: string): Promise<boolean> {
  if (!cookieValue) return false;
  try {
    const { payload } = await jwtVerify(cookieValue, new TextEncoder().encode(resolveAuthSecret()));
    return payload.typ === "admin_mfa" && payload.uid === userId;
  } catch {
    return false;
  }
}

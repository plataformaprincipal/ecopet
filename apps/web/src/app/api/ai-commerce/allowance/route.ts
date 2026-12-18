import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth/require-auth";
import { getAiAllowance } from "@/lib/ai-commerce/plan-access";

export const dynamic = "force-dynamic";

/** GET /api/ai-commerce/allowance — plano ativo e usos grátis restantes no mês. */
export async function GET() {
  const { user, error } = await requireAuth();
  if (error) return apiFailure("AUTH_REQUIRED", "Entre na sua conta.", 401);
  try {
    return apiSuccess(await getAiAllowance(user!.id));
  } catch {
    return apiFailure("UNEXPECTED", "Não foi possível carregar seu saldo.", 500);
  }
}

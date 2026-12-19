import { apiSuccess } from "@/lib/api-response";
import { requireAdminPermission } from "@/lib/admin/erp/access";
import { listManualPixPayments } from "@/lib/payments/manual-pix";

export const dynamic = "force-dynamic";

/** GET /api/admin/financeiro/pix-direto?status=PENDING|ALL */
export async function GET(request: Request) {
  const { error } = await requireAdminPermission("financeiro", "view", "/api/admin/financeiro/pix-direto");
  if (error) return error;
  const status = new URL(request.url).searchParams.get("status") === "ALL" ? "ALL" : "PENDING";
  return apiSuccess({ payments: await listManualPixPayments(status) });
}

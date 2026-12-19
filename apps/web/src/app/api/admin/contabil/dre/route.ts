import { NextResponse } from "next/server";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAdminPermission } from "@/lib/admin/erp/access";
import { writeAuditLog } from "@/lib/audit-log";
import { ApArError } from "@/lib/finance/ap-ar-errors";
import { dreToCsv, dreWithClosing, periodOf } from "@/lib/finance/dre";

export const dynamic = "force-dynamic";

/** GET ?period=AAAA-MM[&format=csv]: DRE gerencial do mês com dados reais e o fechamento vigente. */
export async function GET(req: Request) {
  const { user, error } = await requireAdminPermission("contabil", "view", "/api/admin/contabil/dre");
  if (error || !user) return error!;
  const url = new URL(req.url);
  const period = url.searchParams.get("period") || periodOf(new Date());
  try {
    const data = await dreWithClosing(period);
    if (url.searchParams.get("format") === "csv") {
      const exp = await requireAdminPermission("contabil", "export", "/api/admin/contabil/dre?format=csv");
      if (exp.error) return exp.error;
      await writeAuditLog({ actorId: user.id, action: "EXPORT", module: "contabil", resource: "dre", resourceId: period });
      return new NextResponse("\uFEFF" + dreToCsv(data.live), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="dre-gerencial-${period}.csv"`,
        },
      });
    }
    return apiSuccess(data);
  } catch (e) {
    if (e instanceof ApArError) return apiFailure(e.code, e.code, e.status);
    throw e;
  }
}

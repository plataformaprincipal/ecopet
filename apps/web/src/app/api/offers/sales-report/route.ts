import { requireAuth } from "@/lib/auth/guards";
import { partnerSalesReport } from "@/lib/offers/data-docs";
import { hasFeature } from "@/lib/offers/entitlements";
import { OfferError } from "@/lib/offers/errors";
import { offerFailure } from "@/lib/offers/http";
import { renderPdf, renderXlsx } from "@/lib/offers/render";
import { memberAccess } from "@/lib/offers/team";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;
  const q = new URL(request.url).searchParams;
  const ownerId = q.get("owner") || user.id;
  const format = q.get("format") === "xlsx" ? "xlsx" : "pdf";
  const days = Math.min(365, Math.max(1, Number(q.get("days")) || 30));
  try {
    if (!(await hasFeature(ownerId, "sales_report"))) throw new OfferError("PLAN_REQUIRED", "O relatório de vendas faz parte do Pro Starter ou superior.", 402);
    if (!(await memberAccess("team", ownerId, user.id))) throw new OfferError("FORBIDDEN", "Sem permissão.", 403);
    const doc = await partnerSalesReport(ownerId, { days, byProduct: await hasFeature(ownerId, "product_report") });
    const bytes = format === "xlsx" ? renderXlsx(doc) : await renderPdf(doc, { reference: ownerId.slice(-8), createdAt: new Date(), disclaimer: "Dados dos pedidos registrados na EccoPet. Não substitui a escrituração contábil." });
    return new Response(new Uint8Array(bytes), { headers: { "Content-Type": format === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "application/pdf", "Content-Disposition": `attachment; filename="vendas-${days}-dias.${format}"`, "Cache-Control": "private, no-store" } });
  } catch (e) {
    return offerFailure(e);
  }
}

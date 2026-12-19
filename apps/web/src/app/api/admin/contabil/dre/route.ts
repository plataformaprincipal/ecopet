import { NextResponse } from "next/server";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAdminPermission } from "@/lib/admin/erp/access";
import { writeAuditLog } from "@/lib/audit-log";
import { ApArError } from "@/lib/finance/ap-ar-errors";
import { dreTable, dreToCsv, dreWithClosing, periodOf } from "@/lib/finance/dre";
import { buildXlsx } from "@/lib/ai-commerce/workbook";
import { toPdf } from "@/lib/monetization/matrix";
import { resolveStaticMessage } from "@/lib/i18n/resolver";
import type { TranslationKey } from "@/lib/i18n/types";
import type { LocaleCode } from "@/i18n/locales/registry";

export const dynamic = "force-dynamic";

/** GET ?period=AAAA-MM[&format=csv]: DRE gerencial do mês com dados reais e o fechamento vigente. */
export async function GET(req: Request) {
  const { user, error } = await requireAdminPermission("contabil", "view", "/api/admin/contabil/dre");
  if (error || !user) return error!;
  const url = new URL(req.url);
  const period = url.searchParams.get("period") || periodOf(new Date());
  try {
    const data = await dreWithClosing(period);
    const format = url.searchParams.get("format");
    if (format === "csv" || format === "xlsx" || format === "pdf") {
      const exp = await requireAdminPermission("contabil", "export", `/api/admin/contabil/dre?format=${format}`);
      if (exp.error) return exp.error;
      await writeAuditLog({ actorId: user.id, action: "EXPORT", module: "contabil", resource: "dre", resourceId: period, metadata: { format } });
      const locale = (["pt-BR", "en", "es"].includes(url.searchParams.get("locale") ?? "") ? url.searchParams.get("locale") : "pt-BR") as LocaleCode;
      const tr = (k: string) => resolveStaticMessage(locale, k as TranslationKey) ?? k;
      const labels: Record<string, string> = {};
      for (const l of data.live.lines) labels[l.key] = tr(`erp.dre.l.${l.key}`);
      for (const k of Object.keys(data.live.totals)) labels[`t.${k}`] = tr(`erp.dre.t.${k}`) === `erp.dre.t.${k}` ? k : tr(`erp.dre.t.${k}`);
      const name = `dre-gerencial-${period}`;
      if (format === "csv") {
        return new NextResponse("\uFEFF" + dreToCsv(data.live, labels), {
          headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.csv"` },
        });
      }
      const table = dreTable(data.live, labels);
      if (format === "xlsx") {
        const bytes = buildXlsx([{ name: `DRE ${period}`, headers: table.headers, rows: table.rows }]);
        return new NextResponse(Buffer.from(bytes), {
          headers: {
            "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "Content-Disposition": `attachment; filename="${name}.xlsx"`,
          },
        });
      }
      const bytes = toPdf({
        title: `${tr("erp.dre.title")} - ${period}`,
        subtitle: `${tr("erp.dre.description").slice(0, 160)}`,
        headers: table.headers,
        rows: table.rows,
        weights: [2, 8, 3, 3, 2],
        fontSize: 8,
      });
      return new NextResponse(Buffer.from(bytes), {
        headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}.pdf"` },
      });
    }
    return apiSuccess(data);
  } catch (e) {
    if (e instanceof ApArError) return apiFailure(e.code, e.code, e.status);
    throw e;
  }
}

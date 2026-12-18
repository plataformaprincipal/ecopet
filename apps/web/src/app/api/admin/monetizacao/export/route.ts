import { requireAdmin } from "@/lib/auth/guards";
import { buildXlsx } from "@/lib/ai-commerce/workbook";
import { resolveStaticMessage } from "@/lib/i18n/resolver";
import type { LocaleCode } from "@/i18n/locales/registry";
import type { TranslationKey } from "@/lib/i18n/types";
import { listSkuStates } from "@/lib/monetization/registry";
import { MATRIX_COLUMNS, matrixHeaders, matrixRow, toCsv, toPdf } from "@/lib/monetization/matrix";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { error } = await requireAdmin({ path: "/api/admin/monetizacao/export" });
  if (error) return error;
  const url = new URL(req.url);
  const format = url.searchParams.get("format") ?? "csv";
  const locale = (["pt-BR", "en", "es"].includes(url.searchParams.get("locale") ?? "") ? url.searchParams.get("locale") : "pt-BR") as LocaleCode;
  const t = (key: string) => resolveStaticMessage(locale, key as TranslationKey) ?? resolveStaticMessage("pt-BR" as LocaleCode, key as TranslationKey) ?? key;

  const { rows } = await listSkuStates();
  const headers = matrixHeaders(t);
  const data = rows.map((r) => {
    const m = matrixRow(r, t);
    return MATRIX_COLUMNS.map((c) => m[c]);
  });
  const stamp = new Date().toISOString().slice(0, 10);
  const name = `eccopet-matriz-monetizacao-${stamp}`;

  if (format === "xlsx") {
    const bytes = buildXlsx([{ name: t("mon.export.sheet").slice(0, 31), headers, rows: data }]);
    return new Response(Buffer.from(bytes), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${name}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  }
  if (format === "pdf") {
    const bytes = toPdf({ title: t("mon.export.title"), subtitle: `${t("mon.export.generated")} ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC  |  ${rows.length} SKUs`, headers, rows: data });
    return new Response(Buffer.from(bytes), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}.pdf"`, "Cache-Control": "no-store" },
    });
  }
  return new Response(toCsv(headers, data), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.csv"`, "Cache-Control": "no-store" },
  });
}

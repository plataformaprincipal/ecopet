import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAdminPermission } from "@/lib/admin/erp/access";
import { ApArError, apArSummary, createApAr, listApAr, listCostCenters, AP_AR_CATEGORIES } from "@/lib/finance/ap-ar";

export const dynamic = "force-dynamic";
const PATH = "/api/admin/financeiro/contas";
const Kind = z.enum(["PAYABLE", "RECEIVABLE"]);

/** GET ?kind=PAYABLE|RECEIVABLE&status=OPEN: lista real, resumo do mês e centros de custo ativos. */
export async function GET(req: Request) {
  const { error } = await requireAdminPermission("financeiro", "view", PATH);
  if (error) return error;
  const url = new URL(req.url);
  const kind = Kind.safeParse(url.searchParams.get("kind") ?? "PAYABLE");
  if (!kind.success) return apiFailure("INVALID_KIND", "INVALID_KIND", 400);
  const status = url.searchParams.get("status") || undefined;
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1);
  const [rows, summary, costCenters] = await Promise.all([
    listApAr(kind.data, { status }),
    apArSummary(kind.data, { from, to: now }),
    listCostCenters(),
  ]);
  return apiSuccess({ kind: kind.data, rows, summary, costCenters, categories: AP_AR_CATEGORIES[kind.data] });
}

const Body = z.object({
  kind: Kind,
  description: z.string().trim().min(3).max(500),
  amountCents: z.number().int().positive(),
  dueDate: z.string().min(8),
  competenceDate: z.string().min(8).optional().nullable(),
  category: z.string().max(60).optional().nullable(),
  costCenterId: z.string().max(60).optional().nullable(),
  counterparty: z.string().trim().max(200).optional().nullable(),
  documentRef: z.string().trim().max(200).optional().nullable(),
  attachmentUrl: z.string().trim().url().max(1000).optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export async function POST(req: Request) {
  const { user, error } = await requireAdminPermission("financeiro", "create", PATH);
  if (error || !user) return error!;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiFailure("INVALID_BODY", "INVALID_BODY", 400);
  const b = parsed.data;
  try {
    const row = await createApAr(
      {
        ...b,
        dueDate: new Date(b.dueDate),
        competenceDate: b.competenceDate ? new Date(b.competenceDate) : null,
        costCenterId: b.costCenterId || null,
      },
      user.id
    );
    return apiSuccess({ row }, 201);
  } catch (e) {
    if (e instanceof ApArError) return apiFailure(e.code, e.code, e.status);
    throw e;
  }
}

import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAdminPermission } from "@/lib/admin/erp/access";
import { prisma } from "@/lib/prisma";
import { ApArError, createCostCenter, listCostCenters, setCostCenterActive } from "@/lib/finance/ap-ar";

export const dynamic = "force-dynamic";
const PATH = "/api/admin/financeiro/centros-custo";

export async function GET() {
  const { error } = await requireAdminPermission("financeiro", "view", PATH);
  if (error) return error;
  const [costCenters, departments] = await Promise.all([
    listCostCenters(true),
    prisma.department.findMany({ select: { id: true, name: true, code: true }, orderBy: { name: "asc" } }),
  ]);
  return apiSuccess({ costCenters, departments });
}

const Create = z.object({
  code: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(120),
  departmentId: z.string().max(60).optional().nullable(),
});

export async function POST(req: Request) {
  const { user, error } = await requireAdminPermission("financeiro", "configure", PATH);
  if (error || !user) return error!;
  const parsed = Create.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiFailure("INVALID_BODY", "INVALID_BODY", 400);
  try {
    return apiSuccess({ row: await createCostCenter({ ...parsed.data, departmentId: parsed.data.departmentId || null }, user.id) }, 201);
  } catch (e) {
    if (e instanceof ApArError) return apiFailure(e.code, e.code, e.status);
    throw e;
  }
}

const Toggle = z.object({ id: z.string().min(1).max(60), active: z.boolean() });

/** PATCH: ativa/desativa. Não há exclusão: lançamentos antigos mantêm a referência. */
export async function PATCH(req: Request) {
  const { user, error } = await requireAdminPermission("financeiro", "configure", PATH);
  if (error || !user) return error!;
  const parsed = Toggle.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiFailure("INVALID_BODY", "INVALID_BODY", 400);
  try {
    return apiSuccess({ row: await setCostCenterActive(parsed.data.id, parsed.data.active, user.id) });
  } catch (e) {
    if (e instanceof ApArError) return apiFailure(e.code, e.code, e.status);
    throw e;
  }
}

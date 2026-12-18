import { z } from "zod";
import { Prisma } from "@prisma/client";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { skuProfile } from "@/lib/monetization/classify";
import { isMissingTable } from "@/lib/monetization/registry";
import { REQUIREMENT_CODES } from "@/lib/monetization/types";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ sku: string }> };

/** Requisitos documentais (contrato, licença, revisão jurídica) só passam com atestado do Admin, auditado. */
const DOCUMENTAL = REQUIREMENT_CODES.filter((c) => !["SELLER_MP_CONNECTED", "PROVIDER_APPROVED", "LICENSED_VET_CRMV"].includes(c));
const Body = z.object({
  code: z.enum(DOCUMENTAL as unknown as [string, ...string[]]),
  note: z.string().trim().min(10).max(1000),
  revoke: z.boolean().optional(),
});

export async function POST(req: Request, ctx: Ctx) {
  const { sku: raw } = await ctx.params;
  const sku = decodeURIComponent(raw);
  const { user, error } = await requireAdmin({ path: `/api/admin/monetizacao/${sku}/attest` });
  if (error || !user) return error!;
  const profile = skuProfile(sku);
  if (!profile) return apiFailure("SKU_UNKNOWN", "SKU_UNKNOWN", 404);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiFailure("INVALID_BODY", "INVALID_BODY", 400);
  if (!profile.requirements.includes(parsed.data.code as never)) return apiFailure("NOT_A_REQUIREMENT", "NOT_A_REQUIREMENT", 400);
  try {
    const row = await prisma.monetizationSku.upsert({
      where: { sku },
      update: {},
      create: { sku, lifecycle: profile.defaultLifecycle, executor: profile.executor },
    });
    const config = ((row.config ?? {}) as Record<string, unknown>) ?? {};
    const attestations = { ...((config.attestations ?? {}) as Record<string, unknown>) };
    if (parsed.data.revoke) delete attestations[parsed.data.code];
    else attestations[parsed.data.code] = { by: user.id, at: new Date().toISOString(), note: parsed.data.note };
    await prisma.monetizationSku.update({
      where: { id: row.id },
      data: {
        config: { ...config, attestations } as Prisma.InputJsonValue,
        events: {
          create: {
            actorId: user.id,
            action: parsed.data.revoke ? "ATTESTATION_REVOKED" : "ATTESTATION",
            reason: `${parsed.data.code}: ${parsed.data.note}`,
          },
        },
      },
    });
    return apiSuccess({ attestations });
  } catch (e) {
    if (isMissingTable(e)) return apiFailure("REGISTRY_NOT_MIGRATED", "REGISTRY_NOT_MIGRATED", 503);
    throw e;
  }
}

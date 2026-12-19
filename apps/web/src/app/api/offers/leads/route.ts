import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { OfferError } from "@/lib/offers/errors";
import { asUser } from "@/lib/offers/http";
import { assertCrm } from "@/lib/offers/team";

export const dynamic = "force-dynamic";
const STAGES = ["NEW", "CONTACTED", "PROPOSAL", "WON", "LOST"] as const;
const Lead = z.object({
  name: z.string().trim().min(2).max(120), contact: z.string().max(200).nullish(), notes: z.string().max(2000).nullish(),
  valueCents: z.number().int().min(0).max(1_000_000_000).nullish(), stage: z.enum(STAGES).optional(), unitId: z.string().max(60).nullish(), followUpAt: z.string().datetime({ offset: true }).nullish(),
});
const owner = (r: Request, me: string) => new URL(r.url).searchParams.get("owner") || me;

/** A unidade precisa ser da equipe do mesmo titular. */
async function checkUnit(ownerId: string, unitId?: string | null) {
  if (unitId && !(await prisma.organizationUnit.count({ where: { id: unitId, organization: { slug: `team-${ownerId}` } } }))) throw new OfferError("INVALID_UNIT", "Unidade inválida.");
}
const data = (b: Partial<z.infer<typeof Lead>>) => ({ ...b, ...(b.followUpAt !== undefined ? { followUpAt: b.followUpAt ? new Date(b.followUpAt) : null, notifiedAt: null } : {}) });

export const GET = (r: Request) => asUser(r, null, async (u) => {
  const ownerId = owner(r, u.id);
  await assertCrm(ownerId, u.id, false);
  return { leads: await prisma.partnerLead.findMany({ where: { ownerId }, orderBy: { updatedAt: "desc" }, take: 500 }) };
});
export const POST = (r: Request) => asUser(r, Lead, async (u, b) => {
  const ownerId = owner(r, u.id);
  await assertCrm(ownerId, u.id, true);
  await checkUnit(ownerId, b.unitId);
  return { lead: await prisma.partnerLead.create({ data: { ...data(b), name: b.name, followUpAt: b.followUpAt ? new Date(b.followUpAt) : null, ownerId, createdById: u.id } }) };
});
export const PATCH = (r: Request) => asUser(r, Lead.partial().extend({ id: z.string().max(60) }), async (u, { id, ...b }) => {
  const ownerId = owner(r, u.id);
  await assertCrm(ownerId, u.id, true);
  await checkUnit(ownerId, b.unitId);
  return { updated: (await prisma.partnerLead.updateMany({ where: { id, ownerId }, data: data(b) })).count };
});
export const DELETE = (r: Request) => asUser(r, z.object({ id: z.string().max(60) }), async (u, b) => {
  const ownerId = owner(r, u.id);
  await assertCrm(ownerId, u.id, true);
  return { deleted: (await prisma.partnerLead.deleteMany({ where: { id: b.id, ownerId } })).count };
});

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { COMMERCIAL_TABLE } from "@/lib/monetization/commercial-table";
import { asAdmin } from "@/lib/offers/http";
import { savePartner, setPartnerActive } from "@/lib/offers/partners";
import { isPartnerOffer, requiresRegulatoryId } from "@/lib/offers/specs";

export const dynamic = "force-dynamic";

export const GET = (r: Request) => asAdmin(r, null, async () => {
  const since = new Date(Date.now() - 30 * 86_400_000);
  const rows = await prisma.commercialPartnerChannel.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { referrals: { where: { createdAt: { gte: since } } } } } } });
  return {
    partners: rows.map(({ _count, ...p }) => ({ ...p, clicks30d: _count.referrals })),
    offers: COMMERCIAL_TABLE.filter((o) => isPartnerOffer(o.id)).map((o) => ({ sku: o.id, family: o.family, name: o.offer, regulated: requiresRegulatoryId(o.id) })),
  };
});

const text = (max: number) => z.string().trim().max(max).nullish();
const Input = z.object({
  id: z.string().max(60).optional(), skus: z.array(z.string().max(20)).min(1).max(60), partnerName: z.string().trim().min(2).max(120), legalName: z.string().trim().min(2).max(200),
  cnpj: z.string().min(14).max(20), regulatoryId: text(80), redirectUrl: z.string().max(500), description: text(400), disclaimer: text(1000), supportContact: text(200),
});
export const POST = (r: Request) => asAdmin(r, Input, async (u, { id, ...input }) => ({ partner: await savePartner({ id, input, actorId: u.id }) }));

const Toggle = z.object({ id: z.string().max(60), active: z.boolean(), contractConfirmed: z.boolean().optional(), note: text(1000) });
export const PATCH = (r: Request) => asAdmin(r, Toggle, async (u, b) => ({ partner: await setPartnerActive({ ...b, actorId: u.id }) }));

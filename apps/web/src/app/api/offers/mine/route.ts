import { prisma } from "@/lib/prisma";
import { commercialOffer } from "@/lib/monetization/commercial-table";
import { storageStatus, usageSummary } from "@/lib/offers/entitlements";
import { asUser } from "@/lib/offers/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return asUser(request, null, async (user) => {
    const [rows, plans, storage] = await Promise.all([
      prisma.offerPurchase.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 200, select: { id: true, sku: true, kind: true, status: true, source: true, cycle: true, startsAt: true, endsAt: true, createdAt: true } }),
      usageSummary(user.id),
      storageStatus(user.id),
    ]);
    const name = (sku: string) => commercialOffer(sku)?.offer ?? sku;
    return { purchases: rows.map((r) => ({ ...r, name: name(r.sku) })), plans: plans.map((p) => ({ ...p, name: name(p.sku) })), storage };
  });
}

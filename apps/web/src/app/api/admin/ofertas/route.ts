import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { commercialOffer } from "@/lib/monetization/commercial-table";
import { asAdmin } from "@/lib/offers/http";
import { reviewPlacements } from "@/lib/offers/placements";
import { handleByTeam } from "@/lib/offers/service";

export const dynamic = "force-dynamic";

export const GET = (r: Request) => asAdmin(r, null, async () => {
  const [queue, counts] = await Promise.all([
    prisma.offerPurchase.findMany({
      where: { status: { in: ["AWAITING_REVIEW", "AWAITING_TEAM", "FAILED"] } }, orderBy: { updatedAt: "asc" }, take: 200,
      include: { user: { select: { name: true, email: true } }, placements: true, files: { select: { id: true, role: true, name: true, mimeType: true } } },
    }),
    prisma.offerPurchase.groupBy({ by: ["status"], _count: true }),
  ]);
  return { queue: queue.map(({ output: _o, ...q }) => ({ ...q, name: commercialOffer(q.sku)?.offer ?? q.sku })), counts: Object.fromEntries(counts.map((c) => [c.status, c._count])) };
});

const Body = z.object({ purchaseId: z.string().max(60), action: z.enum(["approve", "reject", "note", "deliver"]), note: z.string().trim().max(2000).optional() });
export const POST = (r: Request) => asAdmin(r, Body, async (u, b) => {
  if (b.action === "approve" || b.action === "reject") await reviewPlacements({ purchaseId: b.purchaseId, approve: b.action === "approve", note: b.note || null, actorId: u.id });
  else await handleByTeam({ purchaseId: b.purchaseId, action: b.action, note: b.note ?? "", actorId: u.id });
  return { ok: true };
});

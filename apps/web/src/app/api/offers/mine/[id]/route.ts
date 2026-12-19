import { after } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { commercialOffer } from "@/lib/monetization/commercial-table";
import { claimExecution, executePurchase } from "@/lib/offers/execute";
import { asUser } from "@/lib/offers/http";
import { ownedPurchase, submitInput } from "@/lib/offers/service";
import { offerSpec } from "@/lib/offers/specs";

export const dynamic = "force-dynamic";
export const maxDuration = 300;
type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return asUser(request, null, async (user) => {
    const p = await ownedPurchase(user.id, id);
    const [files, placements, pet] = await Promise.all([
      prisma.offerFile.findMany({ where: { purchaseId: p.id }, orderBy: { createdAt: "asc" }, select: { id: true, role: true, name: true, mimeType: true, sizeBytes: true } }),
      prisma.offerPlacement.findMany({ where: { purchaseId: p.id }, select: { id: true, slot: true, status: true, title: true, startsAt: true, endsAt: true, impressions: true, clicks: true } }),
      p.petId ? prisma.pet.findUnique({ where: { id: p.petId }, select: { name: true } }) : null,
    ]);
    const o = commercialOffer(p.sku);
    return {
      id: p.id, sku: p.sku, name: o?.offer ?? p.sku, deliver: o?.deliver ?? "", kind: p.kind, status: p.status, source: p.source, cycle: p.cycle,
      startsAt: p.startsAt, endsAt: p.endsAt, deliveredAt: p.deliveredAt, error: p.error, orderId: p.orderId, petName: pet?.name ?? null,
      input: p.input, output: p.output, teamNote: p.kind === "TEAM_SERVICE" || p.status === "AWAITING_TEAM" ? (p.handledById ? p.adminNote : null) : null,
      spec: offerSpec(p.sku), files, placements,
    };
  });
}

/** Envia o formulário e inicia a execução em segundo plano. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return asUser(request, z.object({ input: z.record(z.unknown()) }), async (user, body) => {
    const { run } = await submitInput(user.id, id, body.input);
    if (run && (await claimExecution(id, user.id))) after(() => executePurchase(id));
    return { started: run };
  });
}

/** Retoma uma execução que travou (ex.: servidor reiniciado). */
export async function PATCH(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return asUser(request, null, async (user) => {
    const resumed = await claimExecution(id, user.id);
    if (resumed) after(() => executePurchase(id));
    return { resumed };
  });
}

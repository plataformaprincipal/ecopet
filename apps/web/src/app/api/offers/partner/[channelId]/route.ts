import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { partnerRedirect } from "@/lib/offers/partners";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ channelId: string }> };

/** Leva o cliente ao site do parceiro ativo e registra a indicação. */
export async function GET(request: Request, ctx: Ctx) {
  const { channelId } = await ctx.params;
  const url = new URL(request.url);
  const user = await getCurrentUser().catch(() => null);
  const target = await partnerRedirect({ channelId, sku: url.searchParams.get("sku") ?? "", userId: user?.id ?? null });
  const res = NextResponse.redirect(target ?? new URL("/marketplace", url.origin), 302);
  res.headers.set("Cache-Control", "no-store");
  return res;
}

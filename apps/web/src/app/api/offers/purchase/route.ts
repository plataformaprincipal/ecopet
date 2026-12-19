import { z } from "zod";
import { asUser } from "@/lib/offers/http";
import { purchaseOffer } from "@/lib/offers/purchase";

export const dynamic = "force-dynamic";
const Body = z.object({ sku: z.string().max(20), cycle: z.enum(["month", "year"]).optional(), petId: z.string().max(60).nullish(), usePlan: z.boolean().optional() });

export async function POST(request: Request) {
  return asUser(request, Body, (user, body) =>
    purchaseOffer({ ...body, userId: user.id, role: user.role, idempotencyKey: request.headers.get("Idempotency-Key")?.slice(0, 80) ?? null })
  );
}

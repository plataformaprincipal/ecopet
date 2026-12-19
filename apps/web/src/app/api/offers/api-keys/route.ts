import { z } from "zod";
import { apiOverview, createApiKey, revokeApiKey } from "@/lib/offers/api-keys";
import { asUser } from "@/lib/offers/http";

export const dynamic = "force-dynamic";
export const GET = (r: Request) => asUser(r, null, (u) => apiOverview(u.id));
export const POST = (r: Request) => asUser(r, z.object({ name: z.string().max(60) }), (u, b) => createApiKey(u.id, b.name));
export const DELETE = (r: Request) => asUser(r, z.object({ id: z.string().max(60) }), async (u, b) => { await revokeApiKey(u.id, b.id); return { revoked: true }; });

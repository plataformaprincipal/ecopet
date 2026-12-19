import { z } from "zod";
import { asUser } from "@/lib/offers/http";
import { addMember, addUnit, groupOverview, removeMember, sharedWithMe, type GroupKind } from "@/lib/offers/team";

export const dynamic = "force-dynamic";
const kindOf = (r: Request): GroupKind => (new URL(r.url).searchParams.get("kind") === "team" ? "team" : "family");

export const GET = (r: Request) => asUser(r, null, async (u) => ({ ...(await groupOverview(kindOf(r), u.id)), shared: await sharedWithMe(kindOf(r), u.id) }));
export const POST = (r: Request) =>
  asUser(r, z.union([z.object({ email: z.string().email().max(200), role: z.string() }), z.object({ unit: z.string().trim().min(2).max(80) })]), async (u, b) => {
    if ("unit" in b) await addUnit(u.id, b.unit);
    else await addMember(kindOf(r), u.id, b.email, b.role);
    return { ok: true };
  });
export const DELETE = (r: Request) => asUser(r, z.object({ memberId: z.string().max(60) }), async (u, b) => { await removeMember(kindOf(r), u.id, b.memberId); return { ok: true }; });

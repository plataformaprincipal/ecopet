import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { asUser } from "@/lib/offers/http";
import { schedulePost } from "@/lib/offers/service";

export const dynamic = "force-dynamic";
export const GET = (r: Request) => asUser(r, null, async (u) => ({ posts: await prisma.scheduledSocialPost.findMany({ where: { userId: u.id }, orderBy: { scheduledAt: "desc" }, take: 100 }) }));
export const POST = (r: Request) => asUser(r, z.object({ content: z.string().max(2000), scheduledAt: z.string().datetime({ offset: true }) }), async (u, b) => ({ post: await schedulePost(u.id, b.content, new Date(b.scheduledAt)) }));
export const DELETE = (r: Request) => asUser(r, z.object({ id: z.string().max(60) }), async (u, b) => ({ cancelled: (await prisma.scheduledSocialPost.updateMany({ where: { id: b.id, userId: u.id, status: "PENDING" }, data: { status: "CANCELLED" } })).count }));

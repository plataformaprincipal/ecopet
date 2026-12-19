import { prisma } from "@/lib/prisma";
import { asUser } from "@/lib/offers/http";
import { sharedWithMe } from "@/lib/offers/team";

export const dynamic = "force-dynamic";

/** Visão consolidada, só leitura, dos pets de quem compartilhou a família comigo. */
export const GET = (r: Request) =>
  asUser(r, null, async (u) => {
    const owners = await sharedWithMe("family", u.id);
    const pets = await prisma.pet.findMany({
      where: { deletedAt: null, ownerId: { in: [u.id, ...owners.map((o) => o.ownerId)] } },
      select: { id: true, ownerId: true, name: true, species: true, breed: true, weight: true, photo: true, vaccinations: { orderBy: { date: "desc" }, take: 5, select: { name: true, date: true, nextDue: true } }, reminders: { take: 5, orderBy: { createdAt: "desc" } } },
    });
    return { pets: pets.map((p) => ({ ...p, owner: owners.find((o) => o.ownerId === p.ownerId)?.name ?? null })) };
  });

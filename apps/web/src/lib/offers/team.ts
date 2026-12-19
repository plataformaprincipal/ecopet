import "server-only";
import { prisma } from "@/lib/prisma";
import { createInternalNotification } from "@/lib/notifications/internal";
import { hasFeature, seatLimits } from "./entitlements";
import { OfferError } from "./errors";

export type GroupKind = "family" | "team";
const slug = (kind: GroupKind, ownerId: string) => `${kind}-${ownerId}`;
export const TEAM_ROLES = ["viewer", "editor"] as const;

async function org(kind: GroupKind, ownerId: string) {
  return prisma.organization.upsert({
    where: { slug: slug(kind, ownerId) }, update: {},
    create: { slug: slug(kind, ownerId), name: kind === "family" ? "Família" : "Equipe", type: kind === "family" ? "CLIENT" : "PARTNER", metadata: { ownerId } },
  });
}

export async function groupOverview(kind: GroupKind, ownerId: string) {
  const [limits, o] = await Promise.all([seatLimits(ownerId, kind), prisma.organization.findUnique({ where: { slug: slug(kind, ownerId) }, include: { members: { include: { user: { select: { id: true, name: true, email: true } } }, orderBy: { joinedAt: "asc" } }, units: { where: { isActive: true } } } })]);
  return {
    limits,
    members: (o?.members ?? []).map((m, i) => ({ id: m.id, name: m.user.name, email: m.user.email, role: m.role, unitId: m.unitId, active: i < limits.seats })),
    units: (o?.units ?? []).map((u, i) => ({ id: u.id, name: u.name, active: i < limits.units })),
  };
}

export async function addMember(kind: GroupKind, ownerId: string, email: string, role: string) {
  if (!(TEAM_ROLES as readonly string[]).includes(role)) throw new OfferError("INVALID_ROLE", "Permissão inválida.");
  const user = await prisma.user.findFirst({ where: { email: { equals: email.trim(), mode: "insensitive" } }, select: { id: true } });
  if (!user || user.id === ownerId) throw new OfferError("USER_NOT_FOUND", "Peça para a pessoa criar uma conta na EccoPet com este e-mail primeiro.", 404);
  const { seats } = await seatLimits(ownerId, kind);
  const o = await org(kind, ownerId);
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`offer-team:${o.id}`}))`;
    if ((await tx.organizationMember.count({ where: { organizationId: o.id } })) >= seats) throw new OfferError("SEAT_LIMIT", "Seu plano não tem mais vagas para pessoas.", 409);
    await tx.organizationMember.upsert({ where: { organizationId_userId: { organizationId: o.id, userId: user.id } }, update: { role }, create: { organizationId: o.id, userId: user.id, role } });
  });
  await createInternalNotification({ userId: user.id, type: "SYSTEM", title: kind === "family" ? "Você foi adicionado a uma família" : "Você foi adicionado a uma equipe", body: "O acesso compartilhado já está disponível.", actionUrl: kind === "family" ? "/familia" : "/equipe" }).catch(() => undefined);
}

/** O titular remove; a própria pessoa também pode sair. */
export async function removeMember(kind: GroupKind, actorId: string, memberId: string) {
  const m = await prisma.organizationMember.findUnique({ where: { id: memberId }, include: { organization: true } });
  if (!m || !m.organization.slug.startsWith(`${kind}-`) || (m.organization.slug !== slug(kind, actorId) && m.userId !== actorId)) throw new OfferError("NOT_FOUND", "Pessoa não encontrada.", 404);
  await prisma.organizationMember.delete({ where: { id: m.id } });
}

export async function addUnit(ownerId: string, name: string) {
  const { units } = await seatLimits(ownerId, "team");
  const o = await org("team", ownerId);
  const n = await prisma.organizationUnit.count({ where: { organizationId: o.id, isActive: true } });
  if (n >= units) throw new OfferError("UNIT_LIMIT", "Seu plano não tem mais unidades disponíveis.", 409);
  return prisma.organizationUnit.create({ data: { organizationId: o.id, name: name.trim().slice(0, 80), code: `u${Date.now().toString(36)}`, type: "filial" } });
}

/**
 * Permissão sobre os dados de outro titular. Vale só enquanto o plano dele estiver
 * ativo e a pessoa couber nas vagas contratadas.
 */
export async function memberAccess(kind: GroupKind, ownerId: string, userId: string): Promise<"owner" | "editor" | "viewer" | null> {
  if (ownerId === userId) return "owner";
  const g = await groupOverview(kind, ownerId);
  const user = await prisma.organizationMember.findFirst({ where: { userId, organization: { slug: slug(kind, ownerId) } } });
  const m = user && g.members.find((x) => x.id === user.id && x.active);
  return m ? (m.role === "editor" ? "editor" : "viewer") : null;
}

export async function sharedWithMe(kind: GroupKind, userId: string) {
  const rows = await prisma.organizationMember.findMany({ where: { userId, organization: { slug: { startsWith: `${kind}-` } } }, include: { organization: true } });
  const out: Array<{ ownerId: string; name: string; memberId: string }> = [];
  for (const r of rows) {
    const ownerId = r.organization.slug.slice(kind.length + 1);
    if (!(await memberAccess(kind, ownerId, userId))) continue;
    const owner = await prisma.user.findUnique({ where: { id: ownerId }, select: { name: true } });
    out.push({ ownerId, name: owner?.name ?? "", memberId: r.id });
  }
  return out;
}

export async function assertCrm(ownerId: string, userId: string, write: boolean) {
  if (!(await hasFeature(ownerId, "crm"))) throw new OfferError("PLAN_REQUIRED", "O CRM faz parte do Pro Business ou superior.", 402);
  const access = await memberAccess("team", ownerId, userId);
  if (!access || (write && access === "viewer")) throw new OfferError("FORBIDDEN", "Sem permissão.", 403);
}

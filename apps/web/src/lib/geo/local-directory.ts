import "server-only";

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { normalizeCityName } from "@/lib/geo/br-locations";

export type LocalPartner = {
  userId: string;
  businessName: string;
  category: string;
  description: string | null;
};

export type LocalOng = { id: string; name: string; description: string | null };

export type LocalDirectory = {
  partnerCount: number;
  serviceCount: number;
  ongCount: number;
  partners: LocalPartner[];
  ongs: LocalOng[];
  available: boolean;
};

const EMPTY: LocalDirectory = {
  partnerCount: 0,
  serviceCount: 0,
  ongCount: 0,
  partners: [],
  ongs: [],
  available: false,
};

/** O cadastro aceita cidade digitada; compara com e sem acento, sem diferenciar maiúsculas. */
function cityFilter(city: string): Prisma.StringFilter[] {
  const variants = Array.from(new Set([city, normalizeCityName(city)]));
  return variants.map((v) => ({ equals: v, mode: "insensitive" as const }));
}

/** Parceiros aprovados, serviços ativos e ONGs aprovadas numa cidade. Nunca lança. */
export async function getCityDirectory(uf: string, city: string): Promise<LocalDirectory> {
  if (!process.env.DATABASE_URL) return EMPTY;
  try {
    const state = { equals: uf, mode: "insensitive" as const };
    const partnerWhere: Prisma.PartnerProfileWhereInput = {
      verificationStatus: "APPROVED",
      state,
      OR: cityFilter(city).map((c) => ({ city: c })),
    };
    const ongWhere: Prisma.OngProfileWhereInput = {
      verificationStatus: "APPROVED",
      state,
      OR: cityFilter(city).map((c) => ({ city: c })),
    };
    const serviceWhere: Prisma.ServiceWhereInput = {
      status: "ACTIVE",
      isActive: true,
      approvalStatus: "APPROVED",
      deletedAt: null,
      state,
      OR: cityFilter(city).map((c) => ({ city: c })),
    };
    const [partnerCount, partners, ongCount, ongs, serviceCount] = await Promise.all([
      prisma.partnerProfile.count({ where: partnerWhere }),
      prisma.partnerProfile.findMany({
        where: partnerWhere,
        select: { userId: true, businessName: true, category: true, description: true },
        orderBy: { approvedAt: "desc" },
        take: 12,
      }),
      prisma.ongProfile.count({ where: ongWhere }),
      prisma.ongProfile.findMany({
        where: ongWhere,
        select: { id: true, name: true, tradeName: true, description: true },
        take: 6,
      }),
      prisma.service.count({ where: serviceWhere }),
    ]);
    return {
      partnerCount,
      serviceCount,
      ongCount,
      partners,
      ongs: ongs.map((o) => ({ id: o.id, name: o.tradeName || o.name, description: o.description })),
      available: partnerCount + serviceCount + ongCount > 0,
    };
  } catch {
    return EMPTY;
  }
}

/** Quantos parceiros aprovados existem por cidade de um estado (para a página do estado). */
export async function getStatePartnerCounts(uf: string): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (!process.env.DATABASE_URL) return out;
  try {
    const rows = await prisma.partnerProfile.groupBy({
      by: ["city"],
      where: { verificationStatus: "APPROVED", state: { equals: uf, mode: "insensitive" } },
      _count: { _all: true },
    });
    for (const r of rows) {
      const key = normalizeCityName(r.city);
      out.set(key, (out.get(key) ?? 0) + r._count._all);
    }
  } catch {
    /* sem banco: páginas seguem com "em breve" */
  }
  return out;
}

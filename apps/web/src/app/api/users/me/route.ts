import { prisma } from "@/lib/prisma";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth/require-auth";

export const dynamic = "force-dynamic";

/** Dados do próprio usuário para a interface (antes vinham do servidor Express, desligado em 19/12/2026). */
export async function GET() {
  const { user, error } = await requireAuth();
  if (error) return error;
  const row = await prisma.user.findUnique({
    where: { id: user!.id },
    select: {
      id: true, name: true, email: true, role: true, phone: true, username: true, accountStatus: true,
      mustChangePassword: true, firstLoginRequired: true, isBootstrapUser: true, isMasterAdmin: true, isOrgAdmin: true,
      isVerified: true, isPremium: true,
      pets: { where: { deletedAt: null }, select: { id: true, name: true, photo: true, species: true } },
      gamification: { select: { points: true, level: true } },
      addressRecord: { select: { street: true, number: true, complement: true, district: true, city: true, state: true, zipCode: true, latitude: true, longitude: true } },
    },
  });
  if (!row) return apiFailure("NOT_FOUND", "Usuário não encontrado.", 404);
  const { addressRecord, ...rest } = row;
  return apiSuccess({ user: { ...rest, address: addressRecord } });
}

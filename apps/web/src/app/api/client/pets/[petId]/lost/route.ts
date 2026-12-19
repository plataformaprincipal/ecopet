import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireClient } from "@/lib/auth/require-auth";
import { markPetFound, markPetLost } from "@/lib/client/lost-pet";
import { assertPetOwnership } from "@/lib/client/pet-ownership";

type RouteContext = { params: Promise<{ petId: string }> };

const schema = z.object({
  city: z.string().trim().min(2, "Informe a região onde o pet foi visto.").max(120),
  contact: z.string().trim().min(8, "Informe um telefone para contato.").max(120),
});

async function ownedPet(context: RouteContext) {
  const { user, error } = await requireClient();
  if (error) return { error };
  const { petId } = await context.params;
  if (!(await assertPetOwnership(petId, user!.id))) return { error: apiFailure("NOT_FOUND", "Pet não encontrado.", 404) };
  return { petId, userId: user!.id };
}

/** POST: marca como perdido. DELETE: marca como encontrado. */
export async function POST(request: Request, context: RouteContext) {
  const own = await ownedPet(context);
  if (own.error) return own.error;
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return apiFailure("VALIDATION", parsed.error.errors[0]?.message ?? "Dados inválidos", 400);
  return apiSuccess({ pet: await markPetLost({ petId: own.petId, userId: own.userId, ...parsed.data }) });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const own = await ownedPet(context);
  if (own.error) return own.error;
  return apiSuccess({ pet: await markPetFound({ petId: own.petId, userId: own.userId }) });
}

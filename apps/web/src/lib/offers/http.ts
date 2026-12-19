import "server-only";
import { z } from "zod";
import { apiFailure, apiSuccess } from "@/lib/api-response";
import { requireAdmin, requireAuth, type GuardUser } from "@/lib/auth/guards";
import { CheckoutDisabledError } from "@/lib/commerce/checkout-flags";
import { OfferError } from "./errors";

type Handler<T> = (user: GuardUser, body: T) => Promise<unknown>;

/** Autentica, valida o corpo e traduz erros de negócio. Erro inesperado vira 500 sem vazar detalhe. */
async function run<T>(guard: typeof requireAuth, request: Request, schema: z.ZodType<T> | null, fn: Handler<T>) {
  const { user, error } = await guard();
  if (error || !user) return error!;
  let body = undefined as T;
  if (schema) {
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return apiFailure("VALIDATION", "Dados inválidos.", 400);
    body = parsed.data;
  }
  try {
    return apiSuccess(await fn(user, body));
  } catch (e) {
    return offerFailure(e);
  }
}

export function offerFailure(e: unknown) {
  if (e instanceof OfferError) return apiFailure(e.code, e.message, e.status);
  if (e instanceof CheckoutDisabledError) return apiFailure("CHECKOUT_DISABLED", "Checkout temporariamente desligado.", 409);
  console.error(JSON.stringify({ scope: "OFFERS", message: e instanceof Error ? e.message : "erro" }));
  return apiFailure("ERROR", "Não foi possível concluir. Tente novamente.", 500);
}

export const asUser = <T>(request: Request, schema: z.ZodType<T> | null, fn: Handler<T>) => run(requireAuth, request, schema, fn);
export const asAdmin = <T>(request: Request, schema: z.ZodType<T> | null, fn: Handler<T>) => run(() => requireAdmin({ path: new URL(request.url).pathname }), request, schema, fn);

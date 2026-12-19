import { apiSuccess } from "@/lib/api-response";
import { profileTheme } from "@/lib/offers/pages";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return apiSuccess({ theme: await profileTheme(new URL(request.url).searchParams.get("userId") ?? "") });
}

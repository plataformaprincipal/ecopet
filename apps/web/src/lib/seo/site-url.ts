/**
 * Endereço público canônico (SEO: og:url, canonical, sitemap, robots).
 * Usa NEXT_PUBLIC_SITE_URL quando definido; caso contrário, o domínio oficial.
 * Nunca aponta para *.vercel.app, para não dividir a indexação entre dois domínios.
 */
const OFFICIAL_SITE_URL = "https://www.eccopet.com";

export function resolveSiteUrl(env: Record<string, string | undefined> = process.env): string {
  const candidates = [env.NEXT_PUBLIC_SITE_URL, env.NEXT_PUBLIC_APP_URL, env.NEXTAUTH_URL];
  for (const raw of candidates) {
    const value = raw?.trim();
    if (!value) continue;
    try {
      const url = new URL(value);
      if (url.hostname.endsWith(".vercel.app") || url.hostname === "localhost") continue;
      return url.origin;
    } catch {
      continue;
    }
  }
  return OFFICIAL_SITE_URL;
}

export const SITE_URL = resolveSiteUrl();

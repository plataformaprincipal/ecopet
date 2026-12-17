import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo/site-url";
import { requiresAuth } from "@/lib/auth/routes";
import { BR_STATES, allCityPaths, statePath } from "@/lib/geo/br-locations";

// Rotas públicas estáticas. Só entram as que um visitante abre sem login
// (rotas que pedem login só gerariam redirecionamento para o Google).
const CANDIDATE_ROUTES = [
  "",
  "/cadastro",
  "/marketplace",
  "/marketplace/servicos",
  "/marketplace/produtos",
  "/marketplace/parceiros",
  "/marketplace/emergencia",
  "/marketplace/saude",
  "/adocao",
  "/ia",
  "/contato",
  "/cidades",
  "/termos",
  "/privacidade",
  "/legal/cliente/trocas",
  "/legal/cliente/cancelamento",
  "/legal/cliente/reembolso",
];

export const PUBLIC_SITEMAP_ROUTES = CANDIDATE_ROUTES.filter((r) => !requiresAuth(r || "/"));

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const base: MetadataRoute.Sitemap = PUBLIC_SITEMAP_ROUTES.map((route) => ({
    url: `${SITE_URL}${route || "/"}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: route === "" ? 1 : 0.7,
  }));
  const states: MetadataRoute.Sitemap = BR_STATES.map((s) => ({
    url: `${SITE_URL}${statePath(s)}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.6,
  }));
  const cities: MetadataRoute.Sitemap = allCityPaths().map((p) => ({
    url: `${SITE_URL}${p}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: 0.6,
  }));
  return [...base, ...states, ...cities];
}

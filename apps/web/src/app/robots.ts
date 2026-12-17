import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo/site-url";

const APP_URL = SITE_URL;

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Áreas autenticadas / privadas não devem ser indexadas.
        disallow: [
          "/api/",
          "/admin",
          "/dashboard",
          "/gestor",
          "/partner",
          "/ngo",
          "/client",
          "/configuracoes",
          "/carrinho",
          "/checkout",
          "/checkout-test",
          "/eccopet/checkout",
          "/eccopet/confirmacao",
          "/minha-conta",
          "/eccopet/*/session",
        ],
      },
    ],
    sitemap: `${APP_URL}/sitemap.xml`,
    host: APP_URL,
  };
}

/**
 * Permissões por role para Edge Runtime (middleware).
 * Espelha lib/permissions.ts — manter sincronizado ao alterar matriz de rotas.
 */
import type { AppRole } from "@/lib/edge/types";

export type { AppRole };

export const ADMIN_ONLY_PREFIXES = ["/gestor", "/admin"] as const;

export const PARTNER_ONLY_PREFIXES = ["/partner", "/parceiro", "/dashboard/partner"] as const;

export const NGO_ONLY_PREFIXES = ["/ngo", "/ong", "/dashboard/ong"] as const;

export const ROLE_ROUTE_PREFIXES: Record<AppRole, readonly string[]> = {
  CLIENT: [
    "/agro",
    "/robos",
    "/dashboard",
    "/dashboard/client",
    "/client",
    "/cliente",
    "/cliente/explorar",
    "/cliente/marketplace",
    "/cliente/meu-pet",
    "/cliente/perfil",
    "/cliente/rewards",
    "/dashboard/client/profile",
    "/dashboard/client/pets",
    "/dashboard/client/services",
    "/dashboard/client/appointments",
    "/dashboard/client/orders",
    "/dashboard/messages",
    "/dashboard/support",
    "/servicos",
    "/produtos",
    "/parceiros",
    "/lojas",
    "/carrinho",
    "/checkout",
    "/perfil",
    "/meu-pet",
    "/pets",
    "/inicio",
    "/feed",
    "/feed",
    "/feed/saved",
    "/feed/profile",
    "/dashboard/social",
    "/explorar",
    "/explore",
    "/social",
    "/marketplace",
    "/notificacoes",
    "/ia",
    "/eccopet",
    "/agent",
    "/ofertas",
    "/minhas-ofertas",
    "/familia",
    "/equipe",
    "/assinatura",
    "/agenda",
    "/health",
    "/iot",
    "/chat",
    "/configuracoes",
    "/pedidos",
    "/onboarding",
    "/adocao",
    "/veterinarios",
    "/clinicas",
    "/insights",
    "/checkout",
    "/conta",
  ],
  PARTNER: [
    "/agro",
    "/robos",
    "/dashboard",
    "/partner",
    "/dashboard/partner",
    "/dashboard/partner/profile",
    "/dashboard/partner/services",
    "/dashboard/partner/availability",
    "/dashboard/partner/appointments",
    "/dashboard/partner/products",
    "/dashboard/partner/inventory",
    "/dashboard/partner/orders",
    "/parceiro",
    "/parceiro/comunidade",
    "/parceiro/marketplace",
    "/parceiro/agenda-servicos",
    "/parceiro/atividades-ia",
    "/parceiro/perfil-gestao",
    "/dashboard/messages",
    "/dashboard/support",
    "/dashboard/social",
    "/perfil",
    "/marketplace",
    "/notificacoes",
    "/feed",
    "/feed/profile",
    "/social/mensagens",
    "/agenda",
    "/configuracoes",
    "/pedidos",
    "/eccopet",
    "/agent",
    "/ofertas",
    "/minhas-ofertas",
    "/familia",
    "/equipe",
    "/assinatura",
    "/conta",
  ],
  ONG: [
    "/dashboard",
    "/perfil",
    "/dashboard/ong",
    "/dashboard/ong/profile",
    "/ong",
    "/ong/comunidade",
    "/ong/adocoes",
    "/ong/atividades-ia",
    "/ong/perfil-gestao",
    "/ngo",
    "/dashboard/messages",
    "/dashboard/support",
    "/dashboard/social",
    "/feed",
    "/feed/profile",
    "/adocao",
    "/notificacoes",
    "/social/mensagens",
    "/configuracoes",
    "/eccopet",
    "/agent",
    "/ofertas",
    "/minhas-ofertas",
    "/familia",
    "/equipe",
    "/assinatura",
    "/conta",
  ],
  ADMIN: [
    "/agro",
    "/robos",
    "/gestor",
    "/agent",
    "/ofertas",
    "/minhas-ofertas",
    "/familia",
    "/equipe",
    "/assinatura",
    "/admin",
    "/dashboard",
    "/dashboard/admin",
    "/dashboard/admin/gestor",
    "/dashboard/admin/privacy-requests",
    "/dashboard/admin/accounts",
    "/dashboard/admin/audit-logs",
    "/dashboard/admin/products",
    "/dashboard/admin/orders",
    "/dashboard/admin/reviews",
    "/dashboard/admin/integrations",
    "/dashboard/admin/support",
    "/dashboard/admin/messages",
    "/dashboard/admin/social",
    "/perfil",
    "/feed",
    "/configuracoes",
    "/conta",
  ],
};

export const ROLE_DENIED_PREFIXES: Record<AppRole, readonly string[]> = {
  CLIENT: [
    "/dashboard/clinica",
    "/dashboard/petshop",
    "/dashboard/prestador",
    "/dashboard/seller",
    "/dashboard/veterinario",
    "/dashboard/partner",
    "/dashboard/ong",
    "/dashboard/admin",
    "/partner",
    "/parceiro",
    "/ngo",
    "/ong",
  ],
  PARTNER: [
    "/meu-pet",
    "/pets",
    "/health",
    "/iot",
    "/ia",
    "/inicio",
    "/explorar",
    "/social/reels",
    "/social/stories",
    "/dashboard/ong",
    "/dashboard/client",
    "/dashboard/admin",
    "/ong",
    "/ngo",
    "/cliente",
    "/client",
  ],
  ONG: [
    "/agro",
    "/meu-pet",
    "/pets",
    "/marketplace",
    "/ia",
    "/health",
    "/iot",
    "/dashboard/prestador",
    "/dashboard/seller",
    "/dashboard/client",
    "/dashboard/partner",
    "/dashboard/admin",
    "/parceiro",
    "/partner",
    "/cliente",
    "/client",
  ],
  ADMIN: [
    "/meu-pet",
    "/pets",
    "/marketplace",
    "/ia",
    "/inicio",
    "/feed",
    "/explorar",
    "/social",
    "/dashboard/client",
    "/dashboard/partner",
    "/cliente",
    "/client",
    "/partner",
    "/parceiro",
    "/ngo",
    "/ong",
  ],
};

export function isAdminOnlyPath(pathname: string): boolean {
  return ADMIN_ONLY_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function isPartnerOnlyPath(pathname: string): boolean {
  return PARTNER_ONLY_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function isNgoOnlyPath(pathname: string): boolean {
  return NGO_ONLY_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function pathMatchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function canAccessRoute(role: AppRole, pathname: string): boolean {
  if (pathMatchesPrefix(pathname, "/checkout-test")) {
    return true;
  }

  if (isAdminOnlyPath(pathname)) {
    return role === "ADMIN";
  }

  // Verificação em duas etapas do Admin: o próprio Admin precisa abrir esta página
  // (sem ela, /admin → verificar → painel → /admin vira um laço de redirecionamento).
  if (pathMatchesPrefix(pathname, "/seguranca-admin/verificar")) {
    return role === "ADMIN";
  }

  const denied = ROLE_DENIED_PREFIXES[role] ?? [];
  if (denied.some((p) => pathMatchesPrefix(pathname, p))) {
    return false;
  }

  const allowed = ROLE_ROUTE_PREFIXES[role] ?? [];
  return allowed.some((p) => pathMatchesPrefix(pathname, p));
}

export function getDefaultDashboardPath(role: AppRole): string {
  switch (role) {
    case "ADMIN":
      return "/admin";
    case "PARTNER":
      return "/partner";
    case "ONG":
      return "/ngo";
    case "CLIENT":
      return "/cliente";
    default:
      return "/dashboard";
  }
}

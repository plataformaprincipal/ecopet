import type { LucideIcon } from "lucide-react";
import {
  Home,
  Compass,
  ShoppingBag,
  PawPrint,
  User,
  LayoutDashboard,
  ClipboardList,
  Heart,
  MessageCircle,
  Shield,
  Users,
  UsersRound,
  Settings,
  ShoppingCart,
  Wrench,
  Sparkles,
  Coins,
  Bot,
  Cpu,
  Sprout,
} from "lucide-react";
import type { TranslationKey } from "@/lib/i18n/types";
import type { AppRole } from "@/lib/permissions";
import { isNavActive, type MainNavItem } from "@/lib/navigation/main-nav";

export type RoleNavItem = MainNavItem;

export type RoleSecondaryNavItem = {
  href: string;
  labelKey: TranslationKey;
  icon: LucideIcon;
};

const CLIENT_MAIN: RoleNavItem[] = [
  {
    href: "/social",
    labelKey: "nav.socialNetwork",
    icon: Users,
    match: ["/social", "/feed", "/client/social"],
  },
  {
    href: "/cliente/explorar",
    labelKey: "nav.explore",
    icon: Compass,
    match: ["/cliente/explorar", "/explorar", "/client/explore"],
  },
  {
    href: "/cliente/marketplace",
    labelKey: "nav.marketplace",
    icon: ShoppingBag,
    match: ["/cliente/marketplace", "/marketplace", "/client/marketplace"],
  },
  {
    href: "/eccopet",
    labelKey: "pub.nav.eccopet",
    icon: Sparkles,
    match: ["/eccopet", "/ia", "/cliente/ia", "/cliente/assistente", "/client/eccopet"],
  },
  { href: "/agent", labelKey: "nav.agent", icon: Bot, match: ["/agent"] },
  {
    href: "/cliente/perfil",
    labelKey: "nav.profile",
    icon: User,
    match: ["/cliente/perfil", "/perfil", "/client/profile"],
  },
];

const CLIENT_SECONDARY: RoleSecondaryNavItem[] = [
  { href: "/cliente", labelKey: "nav.myDashboard", icon: LayoutDashboard },
  { href: "/cliente/pets", labelKey: "nav.pets", icon: PawPrint },
  { href: "/cliente/meu-pet", labelKey: "nav.myPet", icon: PawPrint },
  { href: "/carrinho", labelKey: "nav.cart", icon: ShoppingCart },
  { href: "/dashboard/client/orders", labelKey: "nav.orders", icon: ClipboardList },
  { href: "/minhas-ofertas", labelKey: "nav.myOffers", icon: ClipboardList },
  { href: "/ofertas", labelKey: "nav.offers", icon: ShoppingBag },
  { href: "/cliente/rewards", labelKey: "nav.rewards", icon: Coins },
  { href: "/cliente/iot", labelKey: "nav.iot", icon: Cpu },
  { href: "/agro", labelKey: "nav.agro", icon: Sprout },
  { href: "/robos", labelKey: "nav.robots", icon: Bot },
  { href: "/dashboard/messages", labelKey: "nav.messages", icon: MessageCircle },
  { href: "/configuracoes", labelKey: "nav.settings", icon: Settings },
];

const PARTNER_MAIN: RoleNavItem[] = [
  {
    href: "/parceiro/comunidade",
    labelKey: "nav.home",
    icon: Home,
    match: ["/parceiro/comunidade", "/parceiro", "/feed"],
  },
  {
    href: "/parceiro/marketplace",
    labelKey: "nav.marketplace",
    icon: ShoppingBag,
    match: ["/parceiro/marketplace", "/marketplace"],
  },
  {
    href: "/parceiro/atividades-ia",
    labelKey: "nav.myDashboard",
    icon: LayoutDashboard,
    match: ["/parceiro/atividades-ia", "/dashboard/partner"],
  },
  {
    href: "/parceiro/agenda-servicos",
    labelKey: "nav.services",
    icon: Wrench,
    match: ["/parceiro/agenda-servicos", "/dashboard/partner/services", "/dashboard/partner/appointments"],
  },
  { href: "/agent", labelKey: "nav.agent", icon: Bot, match: ["/agent"] },
  {
    href: "/parceiro/perfil-gestao",
    labelKey: "nav.profile",
    icon: User,
    match: ["/parceiro/perfil-gestao", "/perfil"],
  },
];

const PARTNER_SECONDARY: RoleSecondaryNavItem[] = [
  { href: "/partner/pro", labelKey: "nav.proPanel", icon: LayoutDashboard },
  { href: "/minhas-ofertas", labelKey: "nav.myOffers", icon: ClipboardList },
  { href: "/ofertas", labelKey: "nav.offers", icon: ShoppingBag },
  { href: "/dashboard/partner/orders", labelKey: "nav.orders", icon: ClipboardList },
  { href: "/perfil", labelKey: "nav.profile", icon: User },
  { href: "/partner/iot", labelKey: "nav.iot", icon: Cpu },
  { href: "/agro", labelKey: "nav.agro", icon: Sprout },
  { href: "/robos", labelKey: "nav.robots", icon: Bot },
  { href: "/dashboard/messages", labelKey: "nav.messages", icon: MessageCircle },
  { href: "/dashboard/support", labelKey: "nav.support", icon: ClipboardList },
  { href: "/configuracoes", labelKey: "nav.settings", icon: Settings },
];

const ONG_MAIN: RoleNavItem[] = [
  { href: "/ong", labelKey: "nav.myDashboard", icon: LayoutDashboard, match: ["/ong"] },
  { href: "/ong/comunidade", labelKey: "nav.community", icon: UsersRound, match: ["/ong/comunidade"] },
  { href: "/ong/adocoes", labelKey: "nav.adoption", icon: Heart, match: ["/ong/adocoes", "/adocao"] },
  { href: "/ong/atividades-ia", labelKey: "nav.aiActivities", icon: Sparkles, match: ["/ong/atividades-ia"] },
  { href: "/agent", labelKey: "nav.agent", icon: Bot, match: ["/agent"] },
  { href: "/ong/perfil-gestao", labelKey: "nav.profile", icon: User, match: ["/ong/perfil-gestao", "/dashboard/ong/profile", "/perfil"] },
];

const ONG_SECONDARY: RoleSecondaryNavItem[] = [
  { href: "/dashboard/messages", labelKey: "nav.messages", icon: MessageCircle },
  { href: "/dashboard/support", labelKey: "nav.support", icon: ClipboardList },
  { href: "/configuracoes", labelKey: "nav.settings", icon: Settings },
];

const ADMIN_MAIN: RoleNavItem[] = [
  { href: "/admin", labelKey: "nav.adminPanel", icon: Shield, match: ["/admin", "/dashboard/admin", "/gestor"] },
  { href: "/gestor/permissions", labelKey: "nav.users", icon: Users, match: ["/gestor/permissions", "/dashboard/admin/accounts"] },
  {
    href: "/dashboard/admin/integrations",
    labelKey: "nav.integrations",
    icon: Settings,
    match: ["/dashboard/admin/integrations", "/gestor/integrations"],
  },
  { href: "/dashboard/admin/orders", labelKey: "nav.orders", icon: ClipboardList, match: ["/dashboard/admin/orders"] },
  { href: "/admin/agent", labelKey: "nav.agent", icon: Bot, match: ["/admin/agent", "/agent"] },
  { href: "/perfil", labelKey: "nav.profile", icon: User, match: ["/perfil"] },
];

const ADMIN_SECONDARY: RoleSecondaryNavItem[] = [
  { href: "/dashboard/admin/support", labelKey: "nav.support", icon: ClipboardList },
  { href: "/dashboard/admin/messages/reports", labelKey: "nav.reports", icon: Shield },
  { href: "/configuracoes", labelKey: "nav.settings", icon: Settings },
];

export function getNavigationForRole(role: AppRole | null | undefined): {
  main: RoleNavItem[];
  secondary: RoleSecondaryNavItem[];
} {
  switch (role) {
    case "PARTNER":
      return { main: PARTNER_MAIN, secondary: PARTNER_SECONDARY };
    case "ONG":
      return { main: ONG_MAIN, secondary: ONG_SECONDARY };
    case "ADMIN":
      return { main: ADMIN_MAIN, secondary: ADMIN_SECONDARY };
    case "CLIENT":
    default:
      return { main: CLIENT_MAIN, secondary: CLIENT_SECONDARY };
  }
}

export { isNavActive };

"use client";

import { usePathname } from "next/navigation";
import { MainNavigation } from "@/components/shared/navigation/main-navigation";
import { BottomNav } from "@/components/shared/navigation/bottom-nav";
import { PublicAppBar } from "@/components/layouts/public-app-bar";
import { isPublicClientPath, isPublicMarketplacePath } from "@/lib/auth/routes";
import { useFoundationSession } from "@/hooks/use-foundation-session";
import { getNavigationMode } from "@/lib/navigation/secure-nav";
import { isPublicClientShellPath } from "@/lib/public-client/nav";
import { isClientAreaPath } from "@/lib/client/nav";
import { isOngAreaPath } from "@/lib/ong/nav";
import { PublicClientShell } from "@/components/features/public-client/public-client-shell";

const IMMERSIVE_PATHS = ["/feed", "/social", "/eccopet"];
function isImmersivePath(pathname: string) {
  return IMMERSIVE_PATHS.includes(pathname);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { role, loading } = useFoundationSession();
  const mode = getNavigationMode(loading, role);

  const immersive = isImmersivePath(pathname);

  // Enquanto a sessão carrega, páginas públicas já usam a barra pública:
  // evita mostrar a barra lateral "Carregando" para o visitante.
  const usePublicShell =
    isPublicMarketplacePath(pathname) && mode !== "authenticated" && !immersive;

  const usePublicClientShell =
    mode === "unauthenticated" &&
    !immersive &&
    (isPublicClientShellPath(pathname) || isPublicClientPath(pathname)) &&
    pathname !== "/";

  if (usePublicClientShell) {
    return (
      <PublicClientShell>{children}</PublicClientShell>
    );
  }

  if (usePublicShell) {
    return (
      <div className="flex min-h-screen flex-col bg-[var(--ep-bg)] text-[var(--ep-fg)]">
        <PublicAppBar />
        <div className="flex-1">{children}</div>
      </div>
    );
  }

  return <FoundationAppShell role={role}>{children}</FoundationAppShell>;
}

function FoundationAppShell({
  children,
  role,
}: {
  children: React.ReactNode;
  role: ReturnType<typeof useFoundationSession>["role"];
}) {
  const pathname = usePathname();
  const isPartnerArea = pathname.startsWith("/parceiro") || pathname.startsWith("/partner");
  const isClientArea = isClientAreaPath(pathname);
  const isOngArea =
    isOngAreaPath(pathname) || pathname === "/ngo" || pathname.startsWith("/ngo/");
  const isAdminArea = pathname.startsWith("/admin");
  const isImmersive = isImmersivePath(pathname);

  if (isPartnerArea || isClientArea || isOngArea || isAdminArea) {
    return <div className="min-h-screen">{children}</div>;
  }

  // Immersive experiences (Social / EccoPet AI) own their full-width layout.
  if (isImmersive) {
    return (
      <div className="min-h-screen bg-[var(--ep-bg)] text-[var(--ep-fg)]">
        <div className="pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0">{children}</div>
        <BottomNav />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[var(--ep-bg)] text-[var(--ep-fg)]">
      <MainNavigation />
      <div className="flex min-w-0 flex-1 flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0">
        {children}
      </div>
      <BottomNav />
    </div>
  );
}

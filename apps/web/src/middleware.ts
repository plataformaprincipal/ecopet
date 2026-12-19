import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/edge/session";
import { requiresAuth } from "@/lib/edge/routes";
import { canAccessWithAccountStatus } from "@/lib/edge/account-status";
import { requiresAuthoritativeStatus } from "@/lib/edge/authoritative-status";
import {
  canAccessRoute,
  getDefaultDashboardPath,
  isAdminOnlyPath,
  isNgoOnlyPath,
  isPartnerOnlyPath,
  type AppRole,
} from "@/lib/edge/permissions";
import type { AccountStatus } from "@/lib/edge/types";
import { edgeHasAdminMfa } from "@/lib/edge/admin-mfa";
import { ADMIN_MFA_COOKIE, ADMIN_MFA_PATH, adminSecurityEnforced } from "@/lib/admin/security/policy";

function loginRedirect(request: NextRequest, pathname: string) {
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("callbackUrl", pathname);
  return NextResponse.redirect(loginUrl);
}

function unauthorizedRedirect(request: NextRequest) {
  return NextResponse.redirect(new URL("/unauthorized", request.url));
}

function dashboardRedirect(request: NextRequest, role: AppRole) {
  return NextResponse.redirect(new URL(getDefaultDashboardPath(role), request.url));
}

async function fetchAuthoritativeStatus(request: NextRequest, token: string) {
  const checkUrl = new URL("/api/auth/session-check", request.url);
  const res = await fetch(checkUrl, {
    headers: { cookie: `${SESSION_COOKIE}=${token}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const raw = await res.text();
  if (!raw.trim()) return null;
  let body: { success?: boolean; data?: { role: AppRole; accountStatus: AccountStatus } };
  try {
    body = JSON.parse(raw) as typeof body;
  } catch {
    return null;
  }
  if (!body?.success || !body.data) return null;
  return {
    role: body.data.role,
    accountStatus: body.data.accountStatus,
    setCookie: res.headers.get("set-cookie"),
  };
}

function applyRefreshedCookie(response: NextResponse, setCookie: string | null) {
  if (setCookie) response.headers.set("set-cookie", setCookie);
  return response;
}

function isRoleExclusivePath(pathname: string): boolean {
  return isAdminOnlyPath(pathname) || isPartnerOnlyPath(pathname) || isNgoOnlyPath(pathname);
}

function requiredRoleForPath(pathname: string): AppRole | null {
  if (isAdminOnlyPath(pathname)) return "ADMIN";
  if (isPartnerOnlyPath(pathname)) return "PARTNER";
  if (isNgoOnlyPath(pathname)) return "ONG";
  return null;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;

  if (pathname === "/" && token) {
    try {
      const jwt = await verifySessionToken(token);
      const destination =
        jwt.role === "ADMIN"
          ? "/admin"
          : jwt.role === "CLIENT"
            ? "/client"
            : jwt.role === "PARTNER"
              ? "/partner"
              : jwt.role === "ONG"
                ? "/ngo"
                : "/inicio";
      return applyRefreshedCookie(NextResponse.redirect(new URL(destination, request.url)), null);
    } catch {
      /* token inválido — visitante vê landing */
    }
  }

  let role: AppRole | null = null;
  let accountStatus: AccountStatus | null = null;
  let refreshedCookie: string | null = null;

  if (token) {
    try {
      if (requiresAuthoritativeStatus(pathname)) {
        const authoritative = await fetchAuthoritativeStatus(request, token);
        if (authoritative) {
          role = authoritative.role;
          accountStatus = authoritative.accountStatus;
          refreshedCookie = authoritative.setCookie;
        }
      }

      if (!role || !accountStatus) {
        const jwt = await verifySessionToken(token);
        role = jwt.role;
        accountStatus = jwt.accountStatus;
      }

      const statusAccess = canAccessWithAccountStatus(role, accountStatus, pathname);
      if (!statusAccess.allowed && statusAccess.redirectTo) {
        return applyRefreshedCookie(
          NextResponse.redirect(new URL(statusAccess.redirectTo, request.url)),
          refreshedCookie
        );
      }
    } catch {
      role = null;
      accountStatus = null;
    }
  }

  if (pathname === "/inicio") {
    if (!token || !role) {
      return loginRedirect(request, pathname);
    }
    if (!canAccessRoute(role, pathname)) {
      return applyRefreshedCookie(dashboardRedirect(request, role), refreshedCookie);
    }
    return applyRefreshedCookie(
      NextResponse.redirect(
        new URL(role === "CLIENT" ? "/client" : "/feed", request.url)
      ),
      refreshedCookie
    );
  }

  if (isRoleExclusivePath(pathname)) {
    if (!token || !role) {
      return loginRedirect(request, pathname);
    }

    const requiredRole = requiredRoleForPath(pathname);
    if (requiredRole && role !== requiredRole) {
      if (requiredRole === "ADMIN") {
        return applyRefreshedCookie(unauthorizedRedirect(request), refreshedCookie);
      }
      return applyRefreshedCookie(dashboardRedirect(request, role), refreshedCookie);
    }

    if (requiredRole === "ADMIN" && accountStatus !== "ACTIVE") {
      return applyRefreshedCookie(
        NextResponse.redirect(new URL("/perfil", request.url)),
        refreshedCookie
      );
    }

    // Admin: verificação em duas etapas antes de qualquer página (a API responde 401 no guard).
    if (requiredRole === "ADMIN" && !pathname.startsWith("/api/") && adminSecurityEnforced()) {
      let userId = "";
      try {
        userId = (await verifySessionToken(token)).userId;
      } catch {
        return loginRedirect(request, pathname);
      }
      if (!(await edgeHasAdminMfa(request.cookies.get(ADMIN_MFA_COOKIE)?.value, userId))) {
        const target = new URL(ADMIN_MFA_PATH, request.url);
        target.searchParams.set("next", pathname);
        return applyRefreshedCookie(NextResponse.redirect(target), refreshedCookie);
      }
    }

    return applyRefreshedCookie(NextResponse.next(), refreshedCookie);
  }

  if (!requiresAuth(pathname)) {
    return applyRefreshedCookie(NextResponse.next(), refreshedCookie);
  }

  if (!token || !role) {
    return loginRedirect(request, pathname);
  }

  if (!canAccessRoute(role, pathname)) {
    if (isAdminOnlyPath(pathname)) {
      return applyRefreshedCookie(unauthorizedRedirect(request), refreshedCookie);
    }
    return applyRefreshedCookie(dashboardRedirect(request, role), refreshedCookie);
  }

  return applyRefreshedCookie(NextResponse.next(), refreshedCookie);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|opengraph-image|twitter-image|manifest.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|xml|woff|woff2|ttf|otf)$).*)",
  ],
};

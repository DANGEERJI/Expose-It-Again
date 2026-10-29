import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { validateNextPath, isPublicPath } from "./lib/routes";

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // Allow /ui-kit in development mode without authentication
  const isDev = process.env.NODE_ENV !== "production";
  if (isDev && path.startsWith("/ui-kit")) {
    return NextResponse.next();
  }

  const accessToken =
    request.cookies.get("access_token")?.value ||
    request.cookies.get("accessToken")?.value;
  const refreshToken =
    request.cookies.get("refresh_token")?.value ||
    request.cookies.get("refreshToken")?.value;
  const hasToken = Boolean(accessToken || refreshToken);

  const isPublic = isPublicPath(path);
  const isLandingOrAuth =
    path === "/" || path === "/login" || path === "/register";

  // Authenticated user on landing, login or register -> redirect to /dashboard
  if (hasToken && isLandingOrAuth) {
    const nextParam = request.nextUrl.searchParams.get("next");
    const safeNext = validateNextPath(nextParam);
    const destination = safeNext || "/dashboard";
    return NextResponse.redirect(new URL(destination, request.nextUrl));
  }

  // Unauthenticated user on protected route -> redirect to /login?next=...
  if (!hasToken && !isPublic) {
    const requested = request.nextUrl.pathname + request.nextUrl.search;
    const safeNext = validateNextPath(requested);
    const loginUrl = new URL("/login", request.nextUrl);
    if (safeNext && safeNext !== "/dashboard") {
      loginUrl.searchParams.set("next", safeNext);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|geo|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};


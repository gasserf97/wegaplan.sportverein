import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  SESSION_COOKIE_NAME,
  renewedSessionToken,
  sessionCookieOptions,
  sessionCookieSecure,
} from "@/lib/session-token";

import {
  CLUB_PREVIEW_COOKIE,
  CLUB_PREVIEW_HEADER,
  isPlatformHost,
  normalizeHostHeader,
  publicUrlFromRequest,
  slugFromHost,
} from "@/lib/host";
import { isPlatformPublicPath } from "@/lib/marketing";
import { demoClubSlug, isShowcaseMode, legacyDemoRedirectUrl } from "@/lib/showcase";

/** Gleicher Name wie PLATFORM_COOKIE – hier ohne Prisma/bcrypt importieren. */
const PLATFORM_SESSION_COOKIE = "platform_session";

function clubSlugFromQuery(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("club")?.trim().toLowerCase() ?? "";
  if (!raw || raw.includes(".") || raw.includes("/")) return "";
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(raw)) return "";
  return raw;
}

function previewCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: sessionCookieSecure(),
    maxAge,
  };
}

/** Forward pathname so the root layout can enforce the Stammdaten gate. */
export async function proxy(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);
  const host = normalizeHostHeader(
    request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "",
  );
  requestHeaders.set("x-club-host", host);

  const legacyDemo = legacyDemoRedirectUrl(host);
  if (legacyDemo) {
    const destination = new URL(
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
      legacyDemo,
    );
    return NextResponse.redirect(destination, 308);
  }

  const path = request.nextUrl.pathname;
  const onPlatform = isPlatformHost(host);
  const showcase = isShowcaseMode();

  // Marketing-Favicon auf der Betreiber-Domain (nicht Vereinslogo / ASC-Fallback).
  if (
    request.method === "GET" &&
    onPlatform &&
    (path === "/favicon.ico" ||
      path === "/apple-touch-icon.png" ||
      path === "/apple-icon.png" ||
      path.startsWith("/apple-icon"))
  ) {
    const target =
      path === "/favicon.ico"
        ? "/wegaclub-favicon.ico"
        : "/wegaclub-apple-touch-icon.png";
    return NextResponse.rewrite(new URL(target, request.url));
  }

  const queryClub = clubSlugFromQuery(request);
  const cookiePreview =
    request.cookies.get(CLUB_PREVIEW_COOKIE)?.value?.trim().toLowerCase() ?? "";
  const preview =
    queryClub ||
    (cookiePreview && !cookiePreview.includes(".") && !cookiePreview.includes("/")
      ? cookiePreview
      : "");
  if (preview) {
    requestHeaders.set(CLUB_PREVIEW_HEADER, preview);
  }

  if (request.method === "GET" && onPlatform && path.startsWith("/vereine")) {
    const wantOperator =
      request.nextUrl.searchParams.get("betreiber") === "1" ||
      Boolean(request.cookies.get(PLATFORM_SESSION_COOKIE)?.value);
    // Showcase-Kundenlink /vereine → Demo-Verein, Betreiber bleibt über ?betreiber=1.
    if (showcase && !wantOperator) {
      const response = NextResponse.redirect(publicUrlFromRequest(request, "/"));
      response.cookies.set(
        CLUB_PREVIEW_COOKIE,
        demoClubSlug(),
        previewCookieOptions(60 * 60 * 12),
      );
      return withSessionRenewal(request, response);
    }
    const response = NextResponse.next({
      request: { headers: requestHeaders },
    });
    // Plattform-UI: Vorschau-Cookie löschen, damit /vereine wieder Betreiber ist.
    response.cookies.set(CLUB_PREVIEW_COOKIE, "", previewCookieOptions(0));
    return withSessionRenewal(request, response);
  }

  if (
    request.method === "GET" &&
    onPlatform &&
    !preview &&
    !path.startsWith("/vereine") &&
    !path.startsWith("/api")
  ) {
    if (showcase) {
      requestHeaders.set(CLUB_PREVIEW_HEADER, demoClubSlug());
      const response = NextResponse.next({
        request: { headers: requestHeaders },
      });
      response.cookies.set(
        CLUB_PREVIEW_COOKIE,
        demoClubSlug(),
        previewCookieOptions(60 * 60 * 12),
      );
      return withSessionRenewal(request, response);
    }
    // Öffentliche Marketing-Website auf der Betreiber-Domain.
    if (isPlatformPublicPath(path)) {
      return withSessionRenewal(
        request,
        NextResponse.next({ request: { headers: requestHeaders } }),
      );
    }
    return NextResponse.redirect(publicUrlFromRequest(request, "/"));
  }
  if (request.method === "GET" && slugFromHost(host) && path.startsWith("/vereine")) {
    return NextResponse.redirect(publicUrlFromRequest(request, "/"));
  }
  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  if (queryClub) {
    response.cookies.set(
      CLUB_PREVIEW_COOKIE,
      queryClub,
      previewCookieOptions(60 * 60 * 12),
    );
  }
  return withSessionRenewal(request, response);
}

async function withSessionRenewal(request: NextRequest, response: NextResponse) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return response;

  const renewed = await renewedSessionToken(token);
  if (!renewed) return response;

  response.cookies.set(SESSION_COOKIE_NAME, renewed, {
    ...sessionCookieOptions(),
    secure: sessionCookieSecure(),
  });
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|sw.js|manifest.webmanifest|.*\\..*).*)",
    "/favicon.ico",
    "/apple-touch-icon.png",
    "/apple-icon.png",
  ],
};

import { compare } from "bcryptjs";
import { NextResponse } from "next/server";
import { findDemoAccount } from "@/lib/demo-accounts";
import { CLUB_PREVIEW_COOKIE, publicUrlFromRequest } from "@/lib/host";
import { prisma } from "@/lib/prisma";
import {
  createSessionToken,
  sessionCookieOptions,
  sessionCookieSecure,
  SESSION_COOKIE_NAME,
} from "@/lib/session-token";
import { requestHostName, showcaseClubSlug, showsDemoLogins } from "@/lib/showcase";
import { runWithClub } from "@/lib/tenant";

export const dynamic = "force-dynamic";

function failRedirect(request: Request, message: string) {
  return NextResponse.redirect(
    publicUrlFromRequest(
      request,
      `/anmelden?hinweis=${encodeURIComponent(message)}`,
    ),
  );
}

/**
 * Ein-Klick-Demo-Login als Route-Handler.
 * Server Actions auf dem Showcase-Host verlieren oft den Vereinskontext;
 * hier setzen wir Cookie und Session zuverlässig.
 */
export async function POST(request: Request) {
  const host = requestHostName(request.headers);
  if (!showsDemoLogins(host)) {
    return NextResponse.json({ ok: false, error: "not-showcase" }, { status: 404 });
  }
  const slug = showcaseClubSlug(host);

  const form = await request.formData();
  const account = findDemoAccount(String(form.get("username") ?? ""));
  const nextRaw = String(form.get("next") ?? "/");
  const next =
    nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "/";

  if (!account) {
    return failRedirect(request, "Unbekannter Demo-Zugang");
  }

  const club = await prisma.club.findUnique({
    where: { slug },
    select: { id: true, active: true },
  });
  if (!club?.active) {
    return failRedirect(request, "Demo-Verein fehlt");
  }

  const user = await runWithClub(club.id, () =>
    prisma.user.findFirst({
      where: { username: { equals: account.username, mode: "insensitive" } },
    }),
  );

  if (!user || !(await compare(account.password, user.passwordHash))) {
    return failRedirect(request, "Demo-Zugang nicht bereit");
  }

  const token = await createSessionToken({
    id: user.id,
    username: user.username,
    name: user.name,
    email: user.email,
    role: user.role,
  });

  const response = NextResponse.redirect(publicUrlFromRequest(request, next));
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    ...sessionCookieOptions(),
    secure: sessionCookieSecure(),
  });
  response.cookies.set(CLUB_PREVIEW_COOKIE, slug, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: sessionCookieSecure(),
    maxAge: 60 * 60 * 12,
  });
  return response;
}

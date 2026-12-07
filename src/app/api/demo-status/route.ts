import { compare } from "bcryptjs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createSessionToken } from "@/lib/session-token";
import { requestHostName, showcaseClubSlug, showsDemoLogins } from "@/lib/showcase";
import { resolveRequestHost, runWithClub } from "@/lib/tenant";

export const dynamic = "force-dynamic";

/** Nur Showcase: prüft Demo-Bereitschaft ohne Geheimnisse. */
export async function GET(request: Request) {
  const requestHost = requestHostName(request.headers);
  const slug = showcaseClubSlug(requestHost);
  if (!showsDemoLogins(requestHost)) {
    return NextResponse.json({ ok: false, error: "not-showcase" }, { status: 404 });
  }

  const host = await resolveRequestHost();
  const club = await prisma.club.findUnique({
    where: { slug },
    select: { id: true },
  });
  let userCount = -1;
  let adminExists = false;
  let dbError: string | null = null;
  let loginProbe: Record<string, unknown> = {};

  try {
    userCount = club
      ? await runWithClub(club.id, () => prisma.user.count())
      : 0;
    const admin = club
      ? await runWithClub(club.id, () =>
          prisma.user.findFirst({
            where: { username: "admin" },
            select: {
              id: true,
              clubId: true,
              passwordHash: true,
              canLogin: true,
              emailVerifiedAt: true,
              role: true,
              username: true,
              name: true,
              email: true,
            },
          }),
        )
      : null;
    adminExists = Boolean(admin);

    if (admin) {
      try {
        const passwordOk = await compare("Admin1234", admin.passwordHash);
        loginProbe = { ...loginProbe, passwordOk, canLogin: admin.canLogin };
        if (passwordOk) {
          await runWithClub(admin.clubId, async () => {
            const token = await createSessionToken({
              id: admin.id,
              username: admin.username,
              name: admin.name,
              email: admin.email,
              role: admin.role,
            });
            loginProbe = {
              ...loginProbe,
              sessionTokenChars: token.length,
              clubIdPrefix: admin.clubId.slice(0, 8),
            };
          });
        }
      } catch (error) {
        loginProbe = {
          ...loginProbe,
          loginError:
            error instanceof Error
              ? `${error.name}:${error.message.slice(0, 200)}`
              : "unknown",
        };
      }
    } else {
      loginProbe = { adminMissing: true };
    }
  } catch (error) {
    dbError =
      error instanceof Error
        ? `${error.name}:${error.message.slice(0, 180)}`
        : "unknown";
  }

  const [courseCount, planCount] = club
    ? await runWithClub(club.id, () =>
        Promise.all([
          prisma.course.count().catch(() => -1),
          prisma.subscriptionPlan.count().catch(() => -1),
        ]),
      )
    : [0, 0];

  return NextResponse.json({
    ok: !dbError && !("loginError" in loginProbe),
    showcase: true,
    demoClubSlug: slug,
    hostKind: host.kind,
    hostSlug: host.kind === "club" ? host.slug : null,
    hasAuthSecret: Boolean(process.env.AUTH_SECRET?.trim()),
    showcaseModeEnv: process.env.SHOWCASE_MODE?.trim() ?? "",
    renderHost: process.env.RENDER_EXTERNAL_HOSTNAME ?? "",
    userCount,
    adminExists,
    courseCount,
    planCount,
    loginProbe,
    dbError,
  });
}

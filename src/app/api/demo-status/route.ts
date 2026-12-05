import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isShowcaseMode, demoClubSlug } from "@/lib/showcase";
import { resolveRequestHost } from "@/lib/tenant";

export const dynamic = "force-dynamic";

/** Nur Showcase: prüft Demo-Bereitschaft ohne Geheimnisse. */
export async function GET() {
  if (!isShowcaseMode()) {
    return NextResponse.json({ ok: false, error: "not-showcase" }, { status: 404 });
  }

  const host = await resolveRequestHost();
  let userCount = -1;
  let adminExists = false;
  let dbError: string | null = null;
  try {
    userCount = await prisma.user.count();
    adminExists = Boolean(
      await prisma.user.findFirst({
        where: { username: "admin" },
        select: { id: true },
      }),
    );
  } catch (error) {
    dbError =
      error instanceof Error
        ? `${error.name}:${error.message.slice(0, 180)}`
        : "unknown";
  }

  return NextResponse.json({
    ok: !dbError,
    showcase: true,
    demoClubSlug: demoClubSlug(),
    hostKind: host.kind,
    hostSlug: host.kind === "club" ? host.slug : null,
    hasAuthSecret: Boolean(process.env.AUTH_SECRET?.trim()),
    showcaseModeEnv: process.env.SHOWCASE_MODE?.trim() ?? "",
    renderHost: process.env.RENDER_EXTERNAL_HOSTNAME ?? "",
    userCount,
    adminExists,
    dbError,
  });
}

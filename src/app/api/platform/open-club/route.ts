import { NextResponse } from "next/server";
import {
  platformDomain,
  publicUrlFromRequest,
  supportsClubSubdomains,
} from "@/lib/host";
import {
  createPlatformEnterToken,
  getPlatformAdmin,
} from "@/lib/platform-auth";
import { prisma } from "@/lib/prisma";
import {
  clubPublicUrl,
  platformBaseUrl,
  requestHostHeader,
} from "@/lib/tenant";

function isUsablePublicOrigin(value: string) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return host !== "0.0.0.0" && host !== "::" && host !== "[::]";
  } catch {
    return false;
  }
}

/**
 * Top-level navigation (kein Server-Action-Fetch): setzt den Enter-Token
 * und leitet per 303 auf die Vereins-Subdomain weiter. Cross-Origin-Redirects
 * funktionieren so ohne CORS; Server Actions würden POST auf die Subdomain
 * folgen und scheitern.
 */
export async function GET(request: Request) {
  const actor = await getPlatformAdmin();
  if (!actor) {
    return NextResponse.redirect(publicUrlFromRequest(request, "/vereine"));
  }

  const url = new URL(request.url);
  const clubId = (url.searchParams.get("clubId") ?? "").trim();
  if (!clubId) {
    return new Response("clubId fehlt", { status: 400 });
  }

  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: { slug: true, active: true },
  });
  if (!club?.active) {
    return NextResponse.redirect(publicUrlFromRequest(request, "/vereine"));
  }

  const admin = await prisma.user.findFirst({
    where: { clubId, role: "ADMIN" },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (!admin) {
    return NextResponse.redirect(
      publicUrlFromRequest(request, `/vereine/${clubId}`),
    );
  }

  const token = await createPlatformEnterToken({
    userId: admin.id,
    platformAdminId: actor.id,
  });

  const host = await requestHostHeader();
  const preferred = supportsClubSubdomains()
    ? clubPublicUrl(club.slug, host)
    : await platformBaseUrl();
  const fallbackDomain = platformDomain() || "wegaplan.onrender.com";
  const origin = isUsablePublicOrigin(preferred)
    ? preferred
    : `https://${fallbackDomain}`;

  const enter = new URL("/api/platform/enter", origin);
  enter.searchParams.set("token", token);
  enter.searchParams.set("club", club.slug);
  return NextResponse.redirect(enter.toString(), 303);
}

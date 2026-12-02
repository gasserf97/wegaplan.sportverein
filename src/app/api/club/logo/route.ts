import { NextResponse } from "next/server";
import {
  getClubProfile,
  isClubLogoMime,
  readClubLogoBytes,
} from "@/lib/club-profile";

export const runtime = "nodejs";

export async function GET() {
  const profile = await getClubProfile();
  if (
    profile?.logoStorageKey &&
    isClubLogoMime(profile.logoMimeType) &&
    profile.logoMimeType
  ) {
    const file = await readClubLogoBytes();
    if (file) {
      return new NextResponse(new Uint8Array(file), {
        headers: {
          "Content-Type": profile.logoMimeType,
          "Content-Disposition": "inline",
          "Cache-Control": "public, max-age=300",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
  }

  return new NextResponse(null, { status: 404 });
}

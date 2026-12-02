import { NextResponse } from "next/server";
import {
  getClubProfile,
  isClubLogoMime,
  readClubStampBytes,
} from "@/lib/club-profile";

export const runtime = "nodejs";

export async function GET() {
  const profile = await getClubProfile();
  if (
    profile?.stampStorageKey &&
    isClubLogoMime(profile.stampMimeType) &&
    profile.stampMimeType
  ) {
    const file = await readClubStampBytes();
    if (file) {
      return new NextResponse(new Uint8Array(file), {
        headers: {
          "Content-Type": profile.stampMimeType,
          "Content-Disposition": "inline",
          "Cache-Control": "public, max-age=300",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
  }

  return NextResponse.json({ error: "Stempel nicht gefunden." }, { status: 404 });
}

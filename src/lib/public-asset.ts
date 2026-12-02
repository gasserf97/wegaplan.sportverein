import { getClubProfile, readClubLogoBytes, readClubStampBytes } from "@/lib/club-profile";

/**
 * Vereinszeichen und Stempel nur aus den hochgeladenen Dateien des Vereins.
 */
export async function readPublicAsset(
  filename: "asc-logo-icon.png" | "asc-stamp-signature.jpg",
  _options?: { bundledOnly?: boolean },
) {
  if (_options?.bundledOnly) return null;
  try {
    const profile = await getClubProfile();
    if (filename === "asc-logo-icon.png") {
      if (
        profile?.logoMimeType === "image/png" ||
        profile?.logoMimeType === "image/jpeg"
      ) {
        return (await readClubLogoBytes()) ?? null;
      }
      return null;
    }
    if (
      profile?.stampMimeType === "image/png" ||
      profile?.stampMimeType === "image/jpeg"
    ) {
      return (await readClubStampBytes()) ?? null;
    }
    return null;
  } catch {
    return null;
  }
}

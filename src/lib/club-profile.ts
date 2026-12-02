import { ASC_CLUB } from "@/lib/brand";
import { getCurrentClubRecord } from "@/lib/club-settings";
import { prisma } from "@/lib/prisma";
import { isLegacyClub } from "@/lib/tenant";
import { readStoredFile } from "@/lib/uploads";

const LOGO_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

export const CLUB_PROFILE_ID = "club";

export async function getClubProfile() {
  const club = await getCurrentClubRecord();
  return club?.settings ?? null;
}

/** Name des Präsidenten (Einstellungen → Legacy-ClubProfile → Standard nur Lajen). */
export async function getPresidentName() {
  const club = await getCurrentClubRecord();
  const fromSettings = club?.settings?.president?.trim() ?? "";
  if (fromSettings) return fromSettings;

  if (club && !isLegacyClub(club.slug)) return "";

  const profile = await prisma.clubProfile.findUnique({
    where: { id: CLUB_PROFILE_ID },
    select: { presidentName: true },
  });
  const name = profile?.presidentName.trim();
  return name || ASC_CLUB.president;
}

/** Öffentliche URL, nur wenn dieser Verein ein eigenes Logo hat. `v` wechselt mit der Datei. */
export function clubLogoUrl(
  settings: { logoStorageKey: string | null } | null | undefined,
) {
  const key = settings?.logoStorageKey?.trim() ?? "";
  if (!key) return null;
  const file = key.split("/").pop() ?? "logo";
  const version = file.replace(/\.[^.]+$/, "");
  return `/api/club/logo?v=${encodeURIComponent(version)}`;
}

export function clubStampUrl(
  settings: { stampStorageKey: string | null } | null | undefined,
) {
  const key = settings?.stampStorageKey?.trim() ?? "";
  if (!key) return null;
  const file = key.split("/").pop() ?? "stamp";
  const version = file.replace(/\.[^.]+$/, "");
  return `/api/club/stamp?v=${encodeURIComponent(version)}`;
}

export function isClubLogoMime(mimeType: string | null | undefined) {
  return Boolean(mimeType && LOGO_MIME.has(mimeType));
}

export async function readClubLogoBytes() {
  const settings = await getClubProfile();
  return readStoredImage(settings?.logoStorageKey, settings?.logoMimeType);
}

export async function readClubStampBytes() {
  const settings = await getClubProfile();
  return readStoredImage(settings?.stampStorageKey, settings?.stampMimeType);
}

async function readStoredImage(
  storageKey: string | null | undefined,
  mimeType: string | null | undefined,
) {
  const key = storageKey?.trim() ?? "";
  if (!key || !isClubLogoMime(mimeType)) return null;
  try {
    return await readStoredFile(key);
  } catch {
    return null;
  }
}

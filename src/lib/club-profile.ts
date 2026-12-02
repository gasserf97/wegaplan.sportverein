import { ASC_CLUB } from "@/lib/brand";
import { prisma } from "@/lib/prisma";

export const CLUB_PROFILE_ID = "club";

/** Name des Präsidenten. Leer im Profil fällt auf den hinterlegten Vereinsnamen zurück. */
export async function getPresidentName() {
  const profile = await prisma.clubProfile.findUnique({
    where: { id: CLUB_PROFILE_ID },
    select: { presidentName: true },
  });
  const name = profile?.presidentName.trim();
  return name || ASC_CLUB.president;
}

"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { CLUB_PROFILE_ID } from "@/lib/club-profile";
import { getCurrentClubRecord } from "@/lib/club-settings";
import { prisma } from "@/lib/prisma";

export type ClubPresidentState = {
  error?: string;
  saved?: boolean;
};

export async function updateClubPresident(
  _prev: ClubPresidentState,
  formData: FormData,
): Promise<ClubPresidentState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Nur der Haupt-Admin darf den Verein ändern." };

  const presidentName = String(formData.get("presidentName") ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (presidentName.length < 2 || presidentName.length > 80) {
    return { error: "Bitte den Namen des Präsidenten eintragen (2–80 Zeichen)." };
  }

  const club = await getCurrentClubRecord();
  if (club) {
    await prisma.clubSettings.upsert({
      where: { clubId: club.id },
      create: { clubId: club.id, president: presidentName },
      update: { president: presidentName },
    });
  } else {
    await prisma.clubProfile.upsert({
      where: { id: CLUB_PROFILE_ID },
      create: { id: CLUB_PROFILE_ID, presidentName },
      update: { presidentName },
    });
  }

  revalidatePath("/admin/verein");
  revalidatePath("/datenschutz");
  return { saved: true };
}

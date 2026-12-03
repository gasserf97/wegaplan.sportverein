import { cookies } from "next/headers";
import { isolatedClubId } from "@/lib/club-scope";
import { prisma } from "@/lib/prisma";
import { TENNIS_WHATSAPP_MEMBER_COOKIE } from "@/lib/tennis-whatsapp";

/** Klicks der Tennis-WhatsApp-Gruppe, nur für den Verein der Anfrage. */
export async function tennisWhatsAppChoiceCounts() {
  const club = await isolatedClubId();
  const [alreadyMember, noInterest] = await Promise.all([
    prisma.tennisWhatsAppResponse.count({
      where: { choice: "ALREADY_MEMBER", ...club },
    }),
    prisma.tennisWhatsAppResponse.count({
      where: { choice: "NO_INTEREST", ...club },
    }),
  ]);
  return { alreadyMember, noInterest };
}

/** Hinweis ausblenden, wenn diese Person oder dieser Browser schon Mitglied ist. */
export async function tennisWhatsAppInviteDismissed(userId: string | null) {
  const store = await cookies();
  if (store.get(TENNIS_WHATSAPP_MEMBER_COOKIE)?.value === "1") return true;
  if (!userId) return false;
  const existing = await prisma.tennisWhatsAppResponse.findFirst({
    where: { userId, choice: "ALREADY_MEMBER" },
    select: { id: true },
  });
  return Boolean(existing);
}

import type { SessionUser } from "@/lib/auth";
import { shouldShowMembershipNotices } from "@/lib/membership-notices";
import type { CourtSport } from "@/generated/prisma/client";
import { sectionNameMatchesSport } from "@/lib/court-sport";
import { prisma } from "@/lib/prisma";
import { isUserProfileComplete } from "@/lib/profile-gate";
import { hasAnyTennisCourt } from "@/lib/tennis-availability";
import {
  CLUB_MEMBERSHIP_PLAN_ID,
  currentlyValidSubscriptionFilter,
  isPlanPubliclyVisible,
  publiclyVisiblePlanWhere,
} from "@/lib/subscriptions";

export {
  MEMBERSHIP_NOTICES_FROM_MS,
  shouldShowMembershipNotices,
} from "@/lib/membership-notices";

export async function getPublishedMembershipPlan() {
  const preferred = await prisma.subscriptionPlan.findUnique({
    where: { id: CLUB_MEMBERSHIP_PLAN_ID },
  });
  if (preferred && isPlanPubliclyVisible(preferred)) return preferred;

  return prisma.subscriptionPlan.findFirst({
    where: {
      kind: "MEMBERSHIP",
      ...publiclyVisiblePlanWhere(),
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function getMembershipCheckoutPath() {
  const plan = await getPublishedMembershipPlan();
  return plan ? `/abos/${plan.id}` : "/abos";
}

export async function hasActiveClubMembership(userId: string) {
  const { processDueAutoRenewals } = await import("@/lib/subscription-renewal");
  await processDueAutoRenewals();
  const now = new Date();
  const subscription = await prisma.subscription.findFirst({
    where: {
      userId,
      plan: { kind: "MEMBERSHIP" },
      ...currentlyValidSubscriptionFilter(now),
    },
    select: { id: true },
  });
  return Boolean(subscription);
}

export async function hasActiveTennisSeasonCard(userId: string) {
  const { processDueAutoRenewals } = await import("@/lib/subscription-renewal");
  await processDueAutoRenewals();
  return hasActiveTennisSeasonCardNow(userId);
}

async function sectionIdsForSport(sport: CourtSport) {
  const sections = await prisma.section.findMany({
    select: { id: true, name: true },
  });
  return sections
    .filter((section) => sectionNameMatchesSport(section.name, sport))
    .map((section) => section.id);
}

/** Saisonkarte der passenden Sektion (Tennis bzw. Volleyball/Volley). */
export async function hasActiveCourtSeasonCardNow(
  userId: string,
  sport: CourtSport,
) {
  const sectionIds = await sectionIdsForSport(sport);
  if (sectionIds.length === 0) return false;
  const now = new Date();
  const subscription = await prisma.subscription.findFirst({
    where: {
      userId,
      plan: {
        kind: "ADDON",
        sectionId: { in: sectionIds },
      },
      ...currentlyValidSubscriptionFilter(now),
    },
    select: { id: true },
  });
  return Boolean(subscription);
}

export async function hasActiveCourtSeasonCard(
  userId: string,
  sport: CourtSport,
) {
  const { processDueAutoRenewals } = await import("@/lib/subscription-renewal");
  await processDueAutoRenewals();
  return hasActiveCourtSeasonCardNow(userId, sport);
}

/** Ohne Renewal-Nebenwirkung – z. B. für Start-Weiterleitung im Layout. */
export async function hasActiveTennisSeasonCardNow(userId: string) {
  return hasActiveCourtSeasonCardNow(userId, "TENNIS");
}

export async function courtBookingIsFree(userId: string, sport: CourtSport = "TENNIS") {
  return hasActiveCourtSeasonCard(userId, sport);
}

/** Ohne Renewal – für Start-Weiterleitung. */
async function hasActiveClubMembershipNow(userId: string) {
  const now = new Date();
  const subscription = await prisma.subscription.findFirst({
    where: {
      userId,
      plan: { kind: "MEMBERSHIP" },
      ...currentlyValidSubscriptionFilter(now),
    },
    select: { id: true },
  });
  return Boolean(subscription);
}

/**
 * Startziel für angemeldete Nutzer:
 * Stammdaten → Tennis (mit Saisonkarte) → Mitgliedschaften (ohne Vereinsabo) → Kurse.
 */
export async function getLoggedInHomePath(userId: string) {
  if (!(await isUserProfileComplete(userId))) return "/konto/familie";
  if (
    (await hasAnyTennisCourt()) &&
    (await hasActiveTennisSeasonCardNow(userId))
  ) {
    return "/tennisplatz";
  }
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });
  if (
    user?.role !== "ADMIN" &&
    !(await hasActiveClubMembershipNow(userId))
  ) {
    return "/abos";
  }
  return "/kurse";
}

export async function assertClubMembership(user: SessionUser) {
  if (!shouldShowMembershipNotices()) return { ok: true as const };
  if (user.role === "ADMIN") return { ok: true as const };
  if (await hasActiveClubMembership(user.id)) return { ok: true as const };

  const href = await getMembershipCheckoutPath();
  return {
    ok: false as const,
    href,
    error:
      "Bitte zuerst die Vereinsmitgliedschaft abschließen. Ohne gültigen Mitgliedsbeitrag können Sie keine Kurse buchen und keine Tennis-Saisonkarte kaufen.",
  };
}

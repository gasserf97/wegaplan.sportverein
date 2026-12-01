import Link from "next/link";
import type { CourtSport } from "@/generated/prisma/client";
import { CourtBookingCalendar } from "@/components/court-booking";
import { CourtCheckoutCleanup } from "@/components/court-checkout-cleanup";
import { TennisWhatsAppBanner } from "@/components/tennis-whatsapp-invite";
import { expireStalePendingCourtReservations } from "@/app/actions/court-checkout";
import { getCurrentUser } from "@/lib/auth";
import { BOOKING, parseDateParam, toDateParam } from "@/lib/booking";
import {
  courtCheckoutHoldSince,
  reservationDisplayLabel,
} from "@/lib/court-booking";
import { courtPaths, courtPlaceCopy } from "@/lib/court-sport";
import { getSpendableCourtCreditCents } from "@/lib/pending-refund";
import { getServerI18n } from "@/lib/i18n";
import { hasActiveCourtSeasonCard } from "@/lib/membership";
import { canBookLongCourtSlots } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { tennisWhatsAppInviteDismissed } from "@/lib/tennis-whatsapp-status";

export async function CourtCalendarPage({
  sport,
  searchParams,
}: {
  sport: CourtSport;
  searchParams: Promise<{ tag?: string }>;
}) {
  const { t } = await getServerI18n();
  const { tag } = await searchParams;
  const day = parseDateParam(tag);
  const dayIso = toDateParam(day);
  const dayEnd = new Date(day);
  dayEnd.setHours(23, 59, 59, 999);
  const holdSince = courtCheckoutHoldSince();
  const paths = courtPaths(sport);
  const copy = courtPlaceCopy(sport);

  await expireStalePendingCourtReservations();

  const user = await getCurrentUser();
  const longSlots = user ? await canBookLongCourtSlots(user, sport) : false;
  const hasSeasonCard = user
    ? await hasActiveCourtSeasonCard(user.id, sport)
    : false;
  const creditBalanceCents = user
    ? await getSpendableCourtCreditCents(user.id)
    : 0;
  const calendarProfile = user
    ? await prisma.user.findUnique({
        where: { id: user.id },
        select: {
          calendarSyncEnabled: true,
          calendarSyncTennisPromptDismissed: true,
        },
      })
    : null;
  const hideWhatsAppInvite =
    sport === "TENNIS"
      ? await tennisWhatsAppInviteDismissed(user?.id ?? null)
      : true;
  const offerCalendarSync = Boolean(
    calendarProfile &&
      !calendarProfile.calendarSyncEnabled &&
      !calendarProfile.calendarSyncTennisPromptDismissed,
  );

  const [courts, reservations] = await Promise.all([
    prisma.court.findMany({
      where: { active: true, sport },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.courtReservation.findMany({
      where: {
        court: { sport },
        startsAt: { lt: dayEnd },
        endsAt: { gt: day },
        OR: [
          { status: "CONFIRMED" },
          { status: "PENDING", createdAt: { gte: holdSince } },
        ],
      },
      include: {
        user: { select: { id: true, name: true } },
        court: {
          select: { name: true, cancelRefundMinutesBeforeStart: true },
        },
      },
    }),
  ]);

  const sectionIds = courts
    .map((court) => court.sectionId)
    .filter((id): id is string => Boolean(id));
  const sectionCreditRows =
    user && sectionIds.length > 0
      ? await prisma.sectionCreditAccount.findMany({
          where: {
            userId: user.id,
            sectionId: { in: sectionIds },
            balanceCents: { gt: 0 },
          },
          select: { sectionId: true, balanceCents: true },
        })
      : [];
  const sectionCreditCents = Object.fromEntries(
    sectionCreditRows.map((row) => [row.sectionId, row.balanceCents]),
  );
  const messagePrefix = sport === "VOLLEYBALL" ? "volleyball" : "tennis";

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6 sm:py-6">
      <CourtCheckoutCleanup />
      {hideWhatsAppInvite ? null : (
        <div className="mb-3">
          <TennisWhatsAppBanner />
        </div>
      )}
      <CourtBookingCalendar
        dayIso={dayIso}
        basePath={paths.public}
        seasonCardLabel={copy.seasonCard}
        adminDurationHint={copy.adminDurationHint}
        showCategory={sport !== "VOLLEYBALL"}
        courts={courts}
        currentUserId={user?.id ?? null}
        isLoggedIn={Boolean(user)}
        canManageBlocks={longSlots}
        hasSeasonCard={hasSeasonCard}
        creditBalanceCents={creditBalanceCents}
        sectionCreditCents={sectionCreditCents}
        bookerName={user?.name ?? null}
        offerCalendarSync={offerCalendarSync}
        maxDurationHours={
          longSlots ? BOOKING.closeHour - BOOKING.openHour : BOOKING.maxHoursPerBooking
        }
        reservations={reservations.map((r) => {
          const isGuest = !r.userId;
          const hasLabel = Boolean(r.label?.trim());
          return {
            id: r.id,
            courtId: r.courtId,
            courtName:
              r.court?.name ??
              courts.find((c) => c.id === r.courtId)?.name ??
              "",
            userId: r.userId,
            userName: !user
              ? t("tennis.reserved")
              : isGuest && !hasLabel
                ? (r.guestName?.trim() || t("tennis.guestBadge"))
                : reservationDisplayLabel(r),
            label: r.label?.trim() || null,
            seriesId: r.seriesId,
            isGuest,
            guestEmail: r.guestEmail?.trim() || null,
            startsAt: r.startsAt.toISOString(),
            endsAt: r.endsAt.toISOString(),
            priceCents: r.priceCents,
            paidAt: r.paidAt?.toISOString() ?? null,
            cancelRefundMinutesBeforeStart:
              r.court?.cancelRefundMinutesBeforeStart ??
              courts.find((c) => c.id === r.courtId)
                ?.cancelRefundMinutesBeforeStart ??
              120,
          };
        })}
      />

      {user ? (
        <div className="mt-8 border-t border-border pt-6">
          <Link
            href={paths.mine}
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-border px-4 text-sm font-medium hover:bg-muted"
          >
            {t(`${messagePrefix}.myReservations`)}
          </Link>
        </div>
      ) : null}
    </div>
  );
}

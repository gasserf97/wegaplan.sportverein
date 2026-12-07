import type { CourtSport } from "@/generated/prisma/client";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminCourtsPanel } from "@/components/admin-courts";
import { requireAdmin } from "@/lib/auth";
import { isolatedClubId } from "@/lib/club-scope";
import { addDays } from "@/lib/booking";
import { reservationDisplayLabel } from "@/lib/court-booking";
import { courtPaths, courtPlaceCopy } from "@/lib/court-sport";
import { prisma } from "@/lib/prisma";
import { sectionListOrderBy } from "@/lib/section-order";

export async function AdminCourtsScreen({ sport }: { sport: CourtSport }) {
  const admin = await requireAdmin();
  if (!admin) redirect("/admin");

  const now = new Date();
  const weekEnd = addDays(now, 7);
  const paths = courtPaths(sport);
  const copy = courtPlaceCopy(sport);
  const courtWhere = { sport, ...(await isolatedClubId()) };

  const [courts, reservations, weekCounts, upcomingCounts, sections] =
    await Promise.all([
      prisma.court.findMany({
        where: courtWhere,
        orderBy: { sortOrder: "asc" },
      }),
      prisma.courtReservation.findMany({
        where: { status: "CONFIRMED", startsAt: { gte: now }, court: courtWhere },
        include: {
          court: true,
          user: { select: { name: true } },
        },
        orderBy: { startsAt: "asc" },
        take: 30,
      }),
      prisma.courtReservation.groupBy({
        by: ["courtId"],
        where: {
          status: "CONFIRMED",
          startsAt: { gte: now, lte: weekEnd },
          court: courtWhere,
        },
        _count: { _all: true },
      }),
      prisma.courtReservation.groupBy({
        by: ["courtId"],
        where: {
          status: "CONFIRMED",
          startsAt: { gte: now },
          court: courtWhere,
        },
        _count: { _all: true },
      }),
      prisma.section.findMany({
        orderBy: sectionListOrderBy,
        select: { id: true, name: true },
      }),
    ]);

  const countMap = new Map(weekCounts.map((c) => [c.courtId, c._count._all]));
  const upcomingMap = new Map(
    upcomingCounts.map((c) => [c.courtId, c._count._all]),
  );
  const title =
    sport === "VOLLEYBALL" ? "Volleyballplätze" : "Tennisplätze";

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6">
      <Link href="/admin" className="text-sm text-primary underline-offset-4 hover:underline">
        ← Admin
      </Link>
      <h1 className="mt-4 text-4xl text-primary">{title}</h1>
      <p className="mt-2 text-muted-foreground">
        Plätze anlegen, sperren und Reservierungen verwalten.
      </p>
      {sport === "TENNIS" ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href="/admin/tennisplaetze/reporting"
            className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted"
          >
            Saison-Reporting
          </Link>
        </div>
      ) : null}
      <div className="mt-8">
        <AdminCourtsPanel
          sport={sport}
          calendarHref={paths.public}
          seasonCardLabel={copy.seasonCard}
          sections={sections}
          courts={courts.map((c) => ({
            id: c.id,
            name: c.name,
            category: c.category,
            blocked: c.blocked,
            priceCentsPerHour: c.priceCentsPerHour,
            cancelRefundMinutesBeforeStart: c.cancelRefundMinutesBeforeStart,
            sectionId: c.sectionId,
            reservationCount: countMap.get(c.id) ?? 0,
            upcomingCount: upcomingMap.get(c.id) ?? 0,
          }))}
          reservations={reservations.map((r) => {
            const isGuest = !r.userId;
            return {
              id: r.id,
              courtName: r.court.name,
              userName: reservationDisplayLabel(r),
              isGuest,
              guestEmail: r.guestEmail?.trim() || null,
              startsAt: r.startsAt.toISOString(),
              endsAt: r.endsAt.toISOString(),
              createdAt: r.createdAt.toISOString(),
            };
          })}
        />
      </div>
    </div>
  );
}

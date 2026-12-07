import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { getAdminCourseRegistrations, getAdminSubscriptionRegistrations } from "@/lib/admin-all-registrations";
import { isolatedClubId } from "@/lib/club-scope";
import { expireStalePendingEnrollments } from "@/lib/expire-pending";
import { prisma } from "@/lib/prisma";
import { runWithClub } from "@/lib/tenant-context";
import { dueAutoRenewWhere } from "@/lib/subscription-renewal";
import { loadTennisSeasonReport } from "@/lib/tennis-season-report";
import { expiredWaitlistOfferWhere } from "@/lib/waitlist";

const tag = `iso${randomBytes(4).toString("hex")}`;

async function removeFixtures() {
  const clubs = { slug: { startsWith: tag } };
  await prisma.courtReservation.deleteMany({ where: { court: { club: clubs } } });
  await prisma.enrollment.deleteMany({ where: { course: { club: clubs } } });
  await prisma.subscription.deleteMany({ where: { plan: { club: clubs } } });
  await prisma.course.deleteMany({ where: { club: clubs } });
  await prisma.court.deleteMany({ where: { club: clubs } });
  await prisma.subscriptionPlan.deleteMany({ where: { club: clubs } });
  await prisma.user.deleteMany({ where: { club: clubs } });
  await prisma.club.deleteMany({ where: clubs });
}

test("Jobs und Berichte eines Vereins sehen den anderen Verein nicht", async () => {
  await removeFixtures();
  const now = new Date("2026-06-15T12:00:00.000Z");
  const clubs = await Promise.all(
    (["a", "b"] as const).map((side) =>
      prisma.club.create({
        data: {
          name: `${tag}-${side}`,
          slug: `${tag}-${side}`,
          users: {
            create: {
              username: `${tag}-${side}`,
              name: side,
              email: `${tag}-${side}@example.test`,
              phone: "0",
              taxId: "",
              birthDate: new Date("1990-01-01T00:00:00.000Z"),
              passwordHash: "test",
            },
          },
          plans: {
            create: {
              title: `${tag}-${side}`,
              description: "",
              priceCents: 100,
              interval: "MONTHLY",
            },
          },
          courses: {
            create: {
              title: `${tag}-${side}`,
              description: "",
              priceCents: 100,
            },
          },
          courts: {
            create: {
              name: `${tag}-${side}`,
              sport: "TENNIS",
            },
          },
        },
        include: { users: true, plans: true, courses: true, courts: true },
      }),
    ),
  );

  try {
    const [clubA, clubB] = clubs;
    const userA = clubA.users[0];
    const userB = clubB.users[0];
    const planA = clubA.plans[0];
    const planB = clubB.plans[0];
    const courseA = clubA.courses[0];
    const courseB = clubB.courses[0];
    const courtB = clubB.courts[0];
    assert.ok(userA && userB && planA && planB && courseA && courseB && courtB);

    const [subscriptionB] = await Promise.all([
      prisma.subscription.create({
        data: {
          userId: userB.id,
          planId: planB.id,
          status: "ACTIVE",
          autoRenew: true,
          periodEnd: new Date("2026-06-01T00:00:00.000Z"),
          paidCents: 100,
          paidAt: new Date("2026-06-02T00:00:00.000Z"),
        },
      }),
      prisma.subscription.create({
        data: {
          userId: userA.id,
          planId: planA.id,
          status: "ACTIVE",
          autoRenew: true,
          periodEnd: new Date("2026-06-01T00:00:00.000Z"),
          paidCents: 100,
          paidAt: new Date("2026-06-02T00:00:00.000Z"),
        },
      }),
      prisma.enrollment.create({
        data: {
          userId: userB.id,
          courseId: courseB.id,
          status: "PENDING",
          waitlistOfferToken: `${tag}-token`,
          offerExpiresAt: new Date("2026-06-01T00:00:00.000Z"),
        },
      }),
      prisma.enrollment.create({
        data: {
          userId: userA.id,
          courseId: courseA.id,
          status: "PAID",
          paymentMethod: "BANK_TRANSFER",
          paidAt: new Date("2026-06-02T00:00:00.000Z"),
          paidCents: 100,
        },
      }),
      prisma.enrollment.create({
        data: {
          userId: userA.id,
          courseId: courseB.id,
          status: "PAID",
          paymentMethod: "BANK_TRANSFER",
          paidAt: new Date("2026-06-02T00:00:00.000Z"),
          paidCents: 100,
        },
      }),
      prisma.courtReservation.create({
        data: {
          courtId: courtB.id,
          userId: userB.id,
          startsAt: new Date("2026-06-15T15:00:00.000Z"),
          endsAt: new Date("2026-06-15T16:00:00.000Z"),
          status: "CONFIRMED",
        },
      }),
    ]);

    const hiddenRenewals = await runWithClub(clubA.id, async () => {
      return prisma.subscription.findMany({
        where: { id: subscriptionB.id, ...(await dueAutoRenewWhere(now)) },
        select: { id: true },
      });
    });
    const ownRenewals = await runWithClub(clubB.id, async () => {
      return prisma.subscription.findMany({
        where: { id: subscriptionB.id, ...(await dueAutoRenewWhere(now)) },
        select: { id: true },
      });
    });
    assert.equal(hiddenRenewals.length, 0);
    assert.equal(ownRenewals.length, 1);

    const hiddenWaitlist = await runWithClub(clubA.id, async () => {
      return prisma.enrollment.findMany({
        where: await expiredWaitlistOfferWhere(now),
        select: { id: true, course: { select: { clubId: true } } },
      });
    });
    assert.equal(
      hiddenWaitlist.some((row) => row.course.clubId === clubB.id),
      false,
    );
    const ownWaitlist = await runWithClub(clubB.id, async () => {
      return prisma.enrollment.findMany({
        where: await expiredWaitlistOfferWhere(now),
        select: { courseId: true },
      });
    });
    assert.equal(
      ownWaitlist.some((row) => row.courseId === courseB.id),
      true,
    );

    const t = (key: string) => key;
    const registrationsA = await runWithClub(clubA.id, () =>
      getAdminCourseRegistrations({ courseWhere: {}, locale: "de", t }),
    );
    const registrationsB = await runWithClub(clubB.id, () =>
      getAdminCourseRegistrations({ courseWhere: {}, locale: "de", t }),
    );
    assert.deepEqual(
      registrationsA.map((item) => item.title),
      [`${tag}-a`],
    );
    assert.deepEqual(
      registrationsB.map((item) => item.title),
      [`${tag}-b`],
    );

    const membershipsA = await runWithClub(clubA.id, () =>
      getAdminSubscriptionRegistrations({
        subscriptionWhere: {},
        locale: "de",
        t,
      }),
    );
    const membershipsB = await runWithClub(clubB.id, () =>
      getAdminSubscriptionRegistrations({
        subscriptionWhere: {},
        locale: "de",
        t,
      }),
    );
    assert.deepEqual(
      membershipsA.map((item) => item.title),
      [`${tag}-a`],
    );
    assert.deepEqual(
      membershipsB.map((item) => item.title),
      [`${tag}-b`],
    );

    const courtsSeenByA = await runWithClub(clubA.id, async () => {
      const club = await isolatedClubId();
      return prisma.courtReservation.count({
        where: { status: "CONFIRMED", court: { sport: "TENNIS", ...club } },
      });
    });
    const courtsSeenByB = await runWithClub(clubB.id, async () => {
      const club = await isolatedClubId();
      return prisma.courtReservation.count({
        where: { status: "CONFIRMED", court: { sport: "TENNIS", ...club } },
      });
    });
    assert.equal(courtsSeenByA, 0);
    assert.equal(courtsSeenByB, 1);

    const extraCourse = await prisma.course.create({
      data: {
        clubId: clubB.id,
        title: `${tag}-b-offen`,
        description: "",
        priceCents: 100,
      },
    });
    const stale = await prisma.enrollment.create({
      data: {
        userId: userB.id,
        courseId: extraCourse.id,
        status: "PENDING",
        paymentMethod: "STRIPE",
        createdAt: new Date("2020-01-01T00:00:00.000Z"),
      },
    });
    await runWithClub(clubA.id, () => expireStalePendingEnrollments());
    const untouched = await prisma.enrollment.findUnique({
      where: { id: stale.id },
      select: { status: true },
    });
    assert.equal(untouched?.status, "PENDING");
    await runWithClub(clubB.id, () => expireStalePendingEnrollments());
    const expired = await prisma.enrollment.findUnique({
      where: { id: stale.id },
      select: { status: true },
    });
    assert.equal(expired?.status, "CANCELLED");

    const reportA = await runWithClub(clubA.id, () => loadTennisSeasonReport(2026));
    const reportB = await runWithClub(clubB.id, () => loadTennisSeasonReport(2026));
    assert.equal(reportA?.reservationCount, 0);
    assert.equal(reportB?.reservationCount, 1);
  } finally {
    await removeFixtures();
    await prisma.$disconnect();
  }
});

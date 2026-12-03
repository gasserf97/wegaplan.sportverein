import { prisma } from "@/lib/prisma";
import { clearClubHostCache, runWithClub } from "@/lib/tenant";
import { deleteStoredFile } from "@/lib/uploads";

export class ClubDeleteStripeError extends Error {
  constructor() {
    super("stripe");
    this.name = "ClubDeleteStripeError";
  }
}

function stripeSubscriptionGone(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /already (been )?cancel|resource_missing|no such subscription/i.test(
    message,
  );
}

async function stopClubStripeBilling(clubId: string) {
  const { hasStripeAccess } = await import("@/lib/stripe");
  if (!(await hasStripeAccess())) return;

  const { syncStripeRecurringToLocalAutoRenew } = await import(
    "@/lib/stripe-subscription-cancel"
  );
  const subscriptions = await prisma.subscription.findMany({
    where: {
      OR: [{ user: { clubId } }, { plan: { clubId } }, { purchasedBy: { clubId } }],
      AND: [
        {
          OR: [
            { stripeSubscriptionId: { not: null } },
            { stripeSessionId: { not: null } },
          ],
        },
      ],
    },
    select: {
      id: true,
      periodEnd: true,
      stripeSubscriptionId: true,
      stripeSessionId: true,
    },
  });

  for (const subscription of subscriptions) {
    try {
      await syncStripeRecurringToLocalAutoRenew({
        ...subscription,
        autoRenew: false,
      });
    } catch (error) {
      if (!stripeSubscriptionGone(error)) throw new ClubDeleteStripeError();
    }
  }
}

async function storageKeysForClub(clubId: string) {
  const [settings, events, documents] = await Promise.all([
    prisma.clubSettings.findUnique({
      where: { clubId },
      select: { logoStorageKey: true, stampStorageKey: true },
    }),
    prisma.clubEvent.findMany({
      where: { clubId },
      select: { imageStorageKey: true },
    }),
    prisma.enrollmentDocument.findMany({
      where: {
        OR: [
          { enrollment: { course: { clubId } } },
          { enrollment: { user: { clubId } } },
        ],
      },
      select: { storageKey: true },
    }),
  ]);

  return [
    settings?.logoStorageKey ?? "",
    settings?.stampStorageKey ?? "",
    ...events.map((event) => event.imageStorageKey ?? ""),
    ...documents.map((document) => document.storageKey),
  ].filter((key) => key.trim().length > 0);
}

/**
 * Entfernt einen Verein mit Mitgliedern, Kursen, Buchungen und Dateien.
 * Nur für den Betreiber aufrufen.
 */
export async function deleteClubRecord(clubId: string) {
  await stopClubStripeBilling(clubId);

  const storageKeys = await runWithClub(clubId, () => storageKeysForClub(clubId));

  await runWithClub(clubId, () =>
    prisma.$transaction(
      async (tx) => {
        const [users, tickets] = await Promise.all([
          tx.user.findMany({ where: { clubId }, select: { id: true } }),
          tx.supportTicket.findMany({ where: { clubId }, select: { id: true } }),
        ]);
        const userIds = users.map((user) => user.id);
        const ticketIds = tickets.map((ticket) => ticket.id);

        if (ticketIds.length > 0) {
          await tx.supportTicketDailyNotify.deleteMany({
            where: { ticketId: { in: ticketIds } },
          });
        }
        if (userIds.length > 0) {
          await tx.platformEnterToken.deleteMany({
            where: { userId: { in: userIds } },
          });
          await tx.pendingRefundTransfer.deleteMany({
            where: { userId: { in: userIds } },
          });
          await tx.creditTransaction.deleteMany({
            where: { userId: { in: userIds } },
          });
        }

        await tx.accountingExclusion.deleteMany({ where: { clubId } });
        await tx.enrollment.deleteMany({
          where: {
            OR: [
              { course: { clubId } },
              { user: { clubId } },
              { purchasedBy: { clubId } },
            ],
          },
        });
        await tx.subscription.deleteMany({
          where: {
            OR: [
              { user: { clubId } },
              { purchasedBy: { clubId } },
              { plan: { clubId } },
            ],
          },
        });
        await tx.courtReservation.deleteMany({
          where: { court: { clubId } },
        });
        await tx.deviceReservation.deleteMany({
          where: { device: { clubId } },
        });
        await tx.clubEvent.deleteMany({ where: { clubId } });
        await tx.course.deleteMany({ where: { clubId } });
        await tx.court.deleteMany({ where: { clubId } });
        await tx.device.deleteMany({ where: { clubId } });
        await tx.subscriptionPlan.deleteMany({ where: { clubId } });
        await tx.supportTicket.deleteMany({ where: { clubId } });
        await tx.section.deleteMany({ where: { clubId } });
        await tx.user.updateMany({
          where: { clubId, managedById: { not: null } },
          data: { managedById: null },
        });
        await tx.user.deleteMany({ where: { clubId } });
        await tx.club.delete({ where: { id: clubId } });
      },
      { timeout: 30_000 },
    ),
  );

  for (const storageKey of storageKeys) {
    await deleteStoredFile(storageKey);
  }
  clearClubHostCache();
}

"use server";

import { revalidatePath } from "next/cache";
import { isSuccessfulAccountingPayment } from "@/lib/accounting";
import { requireAdmin } from "@/lib/auth";
import { getServerI18n } from "@/lib/i18n";
import { getPlatformAdmin } from "@/lib/platform-auth";
import { prisma } from "@/lib/prisma";
import { runWithClub } from "@/lib/tenant";
import { deleteStoredFile } from "@/lib/uploads";

export async function deleteAccountingPaymentAction(
  paymentKey: string,
): Promise<{ error?: string }> {
  const admin = await requireAdmin();
  const { t } = await getServerI18n();
  if (!admin) return { error: t("accounting.deleteForbidden") };

  if (!(await isSuccessfulAccountingPayment(paymentKey))) {
    return { error: t("accounting.deleteFailed") };
  }

  await prisma.accountingExclusion.upsert({
    where: { paymentKey },
    create: { paymentKey, excludedById: admin.id },
    update: {},
  });

  revalidatePath("/admin/buchhaltung");
  return {};
}

async function clubAccountingExclusionKeys(clubId: string) {
  const exclusions = await prisma.accountingExclusion.findMany({
    select: { paymentKey: true },
  });
  if (exclusions.length === 0) return [] as string[];

  const planPayIds: string[] = [];
  const planIds: string[] = [];
  const courseIds: string[] = [];
  const courtIds: string[] = [];
  const deviceIds: string[] = [];

  for (const { paymentKey } of exclusions) {
    if (paymentKey.startsWith("plan-pay-")) {
      planPayIds.push(paymentKey.slice("plan-pay-".length));
    } else if (paymentKey.startsWith("plan-")) {
      planIds.push(paymentKey.slice("plan-".length));
    } else if (paymentKey.startsWith("course-")) {
      courseIds.push(paymentKey.slice("course-".length));
    } else if (paymentKey.startsWith("court-")) {
      courtIds.push(paymentKey.slice("court-".length));
    } else if (paymentKey.startsWith("device-")) {
      deviceIds.push(paymentKey.slice("device-".length));
    }
  }

  const [planPays, plans, courses, courts, devices] = await Promise.all([
    planPayIds.length
      ? prisma.subscriptionPayment.findMany({
          where: {
            id: { in: planPayIds },
            subscription: { user: { clubId } },
          },
          select: { id: true },
        })
      : Promise.resolve([] as { id: string }[]),
    planIds.length
      ? prisma.subscription.findMany({
          where: { id: { in: planIds }, user: { clubId } },
          select: { id: true },
        })
      : Promise.resolve([] as { id: string }[]),
    courseIds.length
      ? prisma.enrollment.findMany({
          where: { id: { in: courseIds }, course: { clubId } },
          select: { id: true },
        })
      : Promise.resolve([] as { id: string }[]),
    courtIds.length
      ? prisma.courtReservation.findMany({
          where: { id: { in: courtIds }, court: { clubId } },
          select: { id: true },
        })
      : Promise.resolve([] as { id: string }[]),
    deviceIds.length
      ? prisma.deviceReservation.findMany({
          where: { id: { in: deviceIds }, device: { clubId } },
          select: { id: true },
        })
      : Promise.resolve([] as { id: string }[]),
  ]);

  const allowed = new Set<string>([
    ...planPays.map((row) => `plan-pay-${row.id}`),
    ...plans.map((row) => `plan-${row.id}`),
    ...courses.map((row) => `course-${row.id}`),
    ...courts.map((row) => `court-${row.id}`),
    ...devices.map((row) => `device-${row.id}`),
  ]);

  return exclusions
    .map((row) => row.paymentKey)
    .filter((key) => allowed.has(key));
}

/**
 * Superadmin auf der Vereinsübersicht: Kursanmeldungen, Abos und Buchhaltung
 * eines Vereins zurücksetzen (ohne Simulation / ohne Vereins-Login).
 */
export async function resetClubAccountingBookingsAction(
  clubId: string,
): Promise<{
  error?: string;
  enrollments?: number;
  subscriptions?: number;
}> {
  const { t } = await getServerI18n();
  const superadmin = await getPlatformAdmin();
  if (!superadmin) {
    return { error: t("accounting.resetBookingsForbidden") };
  }

  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: { id: true },
  });
  if (!club) {
    return { error: t("accounting.resetBookingsForbidden") };
  }

  return runWithClub(club.id, async () => {
    const [enrollments, subscriptions, clubUserIds, sectionIds] =
      await Promise.all([
        prisma.enrollment.findMany({
          where: { course: { clubId: club.id } },
          select: {
            id: true,
            documents: { select: { storageKey: true } },
          },
        }),
        prisma.subscription.findMany({
          where: {
            OR: [{ user: { clubId: club.id } }, { plan: { clubId: club.id } }],
          },
          select: { id: true },
        }),
        prisma.user.findMany({
          where: { clubId: club.id },
          select: { id: true },
        }),
        prisma.section.findMany({
          where: { clubId: club.id },
          select: { id: true },
        }),
      ]);

    const enrollmentIds = enrollments.map((row) => row.id);
    const subscriptionIds = subscriptions.map((row) => row.id);
    const userIds = clubUserIds.map((row) => row.id);
    const sectionIdList = sectionIds.map((row) => row.id);
    const exclusionKeys = await clubAccountingExclusionKeys(club.id);

    for (const enrollment of enrollments) {
      for (const doc of enrollment.documents) {
        await deleteStoredFile(doc.storageKey);
      }
    }

    await prisma.$transaction(async (tx) => {
      if (enrollmentIds.length > 0 || subscriptionIds.length > 0) {
        await tx.pendingRefundTransfer.deleteMany({
          where: {
            OR: [
              ...(enrollmentIds.length
                ? [{ enrollmentId: { in: enrollmentIds } }]
                : []),
              ...(subscriptionIds.length
                ? [{ subscriptionId: { in: subscriptionIds } }]
                : []),
            ],
          },
        });
      }

      if (userIds.length > 0) {
        await tx.creditTransaction.deleteMany({
          where: {
            OR: [
              { userId: { in: userIds } },
              ...(enrollmentIds.length
                ? [{ enrollmentId: { in: enrollmentIds } }]
                : []),
              ...(subscriptionIds.length
                ? [{ subscriptionId: { in: subscriptionIds } }]
                : []),
            ],
          },
        });

        await tx.user.updateMany({
          where: { id: { in: userIds } },
          data: { creditBalanceCents: 0 },
        });
      }

      if (sectionIdList.length > 0) {
        await tx.sectionCreditAccount.updateMany({
          where: { sectionId: { in: sectionIdList } },
          data: { balanceCents: 0 },
        });
      }

      if (exclusionKeys.length > 0) {
        await tx.accountingExclusion.deleteMany({
          where: { paymentKey: { in: exclusionKeys } },
        });
      }

      if (enrollmentIds.length > 0) {
        await tx.enrollmentDocument.deleteMany({
          where: { enrollmentId: { in: enrollmentIds } },
        });
        await tx.enrollment.deleteMany({
          where: { id: { in: enrollmentIds } },
        });
      }

      if (subscriptionIds.length > 0) {
        await tx.subscriptionPayment.deleteMany({
          where: { subscriptionId: { in: subscriptionIds } },
        });
        await tx.subscription.deleteMany({
          where: { id: { in: subscriptionIds } },
        });
      }
    });

    revalidatePath(`/vereine/${club.id}`);
    revalidatePath("/vereine");
    revalidatePath("/admin/buchhaltung");
    revalidatePath("/admin/kurse");
    revalidatePath("/admin/abos");
    revalidatePath("/kurse");
    revalidatePath("/abos");
    revalidatePath("/konto", "layout");

    return {
      enrollments: enrollmentIds.length,
      subscriptions: subscriptionIds.length,
    };
  });
}

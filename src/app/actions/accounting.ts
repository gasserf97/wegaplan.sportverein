"use server";

import { revalidatePath } from "next/cache";
import { isSuccessfulAccountingPayment } from "@/lib/accounting";
import {
  getSessionPlatformImpersonatorId,
  requireAdmin,
} from "@/lib/auth";
import { getServerI18n } from "@/lib/i18n";
import { prisma } from "@/lib/prisma";
import { currentClubId } from "@/lib/tenant";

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

/** Nur Plattform-Superadmin (Als Admin öffnen), nicht Vereins-Hauptadmin. */
async function requirePlatformSuperadmin() {
  const platformAdminId = await getSessionPlatformImpersonatorId();
  if (!platformAdminId) return null;
  return prisma.platformAdmin.findUnique({
    where: { id: platformAdminId },
    select: { id: true },
  });
}

/** Ausgeschlossene Zahlungseingänge dieses Vereins (Keys). */
export async function listClubAccountingExclusionKeys(clubId: string) {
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

/** Entfernte Buchhaltungseinträge dieses Vereins wieder einblenden. */
export async function resetAccountingExclusionsAction(): Promise<{
  error?: string;
  restored?: number;
}> {
  const { t } = await getServerI18n();
  const superadmin = await requirePlatformSuperadmin();
  if (!superadmin) {
    return { error: t("accounting.resetExclusionsForbidden") };
  }

  const clubId = await currentClubId();
  if (!clubId) {
    return { error: t("accounting.resetExclusionsForbidden") };
  }

  const keys = await listClubAccountingExclusionKeys(clubId);
  if (keys.length === 0) {
    return { restored: 0 };
  }

  await prisma.accountingExclusion.deleteMany({
    where: { paymentKey: { in: keys } },
  });

  revalidatePath("/admin/buchhaltung");
  return { restored: keys.length };
}

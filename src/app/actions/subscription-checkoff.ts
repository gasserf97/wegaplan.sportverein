"use server";

import { requireCourseManager } from "@/lib/auth";
import { canManagePlan } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { revalidateSubscriptionViews } from "@/lib/revalidate-subscriptions";

export async function setSubscriptionCheckedOff(
  subscriptionId: string,
  checked: boolean,
): Promise<{ ok: true } | { error: string }> {
  const manager = await requireCourseManager();
  if (!manager) return { error: "Bitte erneut anmelden." };

  const subscription = await prisma.subscription.findUnique({
    where: { id: subscriptionId },
    select: {
      id: true,
      periodEnd: true,
      planId: true,
      plan: {
        select: { kind: true, sectionId: true, createdById: true },
      },
    },
  });
  if (!subscription) return { error: "Anmeldung nicht gefunden." };
  if (subscription.plan.kind !== "ADDON") {
    return { error: "Abhaken gibt es nur bei Zusatzmitgliedschaften." };
  }
  if (!(await canManagePlan(manager.id, subscription.plan))) {
    return { error: "Keine Berechtigung für diese Mitgliedschaft." };
  }

  await prisma.subscription.update({
    where: { id: subscription.id },
    data: checked
      ? {
          checkedOffAt: new Date(),
          checkedOffById: manager.id,
          checkedOffPeriodEnd: subscription.periodEnd,
        }
      : {
          checkedOffAt: null,
          checkedOffById: null,
          checkedOffPeriodEnd: null,
        },
  });

  revalidateSubscriptionViews(subscription.planId);
  return { ok: true };
}

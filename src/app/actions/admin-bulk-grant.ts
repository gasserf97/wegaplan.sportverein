"use server";

import { revalidatePath } from "next/cache";
import { activateSubscription } from "@/lib/activate-subscription";
import { requireAdmin } from "@/lib/auth";
import { sendCourseEnrollmentConfirmations } from "@/lib/booking-confirmation";
import { getOrCreateCourseEnrollment } from "@/lib/course-enrollment";
import { prisma } from "@/lib/prisma";
import { revalidateEnrollmentViews } from "@/lib/revalidate-enrollments";
import { findOpenSubscriptionForPlan } from "@/lib/subscription-open";
import { revalidateSubscriptionViews } from "@/lib/revalidate-subscriptions";

export type AdminBulkGrantState =
  | {
      ok: true;
      added: number;
      skipped: number;
      message: string;
    }
  | { error: string }
  | null;

async function ensureSubscriptionForGrant(userId: string, planId: string) {
  const plan = await prisma.subscriptionPlan.findUnique({ where: { id: planId } });
  if (!plan) {
    return { ok: false as const, error: "Mitgliedschaft nicht gefunden." };
  }

  const open = await findOpenSubscriptionForPlan(userId, planId);
  const existing = open.subscription;

  if (
    existing?.status === "ACTIVE" &&
    (open.currentlyValid ||
      !existing.periodEnd ||
      existing.periodEnd >= new Date())
  ) {
    return {
      ok: false as const,
      alreadyActive: true as const,
      error: "Bereits aktiv.",
    };
  }

  if (existing?.status === "ACTIVE") {
    const renewed = await prisma.subscription.update({
      where: { id: existing.id },
      data: {
        status: "PENDING",
        autoRenew: false,
        paidAt: null,
        paidCents: null,
        creditAppliedCents: 0,
        paymentMethod: null,
        paymentReference: null,
        bankTransferGroupId: null,
        bankTransferApprovedAt: null,
        bankTransferApprovedById: null,
        stripeSessionId: null,
      },
    });
    return { ok: true as const, plan, subscription: renewed };
  }

  const subscription =
    existing ??
    (await prisma.subscription.create({
      data: {
        userId,
        planId,
        status: "PENDING",
        autoRenew: false,
      },
    }));

  return { ok: true as const, plan, subscription };
}

export async function adminBulkFreeGrantAction(
  _prev: AdminBulkGrantState,
  formData: FormData,
): Promise<AdminBulkGrantState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "Nur Haupt-Administratoren." };

  const targetType = String(formData.get("targetType") ?? "").trim();
  const targetId = String(formData.get("targetId") ?? "").trim();
  const memberIds = formData
    .getAll("memberIds")
    .map((value) => String(value).trim())
    .filter(Boolean);

  if (targetType !== "course" && targetType !== "plan") {
    return { error: "Bitte Kurs oder Mitgliedschaft wählen." };
  }
  if (!targetId) {
    return { error: "Bitte ein Angebot wählen." };
  }
  if (memberIds.length === 0) {
    return { error: "Bitte mindestens eine Person auswählen." };
  }

  const uniqueMemberIds = [...new Set(memberIds)];
  const people = await prisma.user.findMany({
    where: { id: { in: uniqueMemberIds } },
    select: { id: true, name: true },
  });
  if (people.length !== uniqueMemberIds.length) {
    return { error: "Mindestens eine Person wurde nicht gefunden." };
  }

  let added = 0;
  let skipped = 0;
  const errors: string[] = [];

  if (targetType === "course") {
    const course = await prisma.course.findUnique({ where: { id: targetId } });
    if (!course) return { error: "Kurs nicht gefunden." };

    const paidIds: string[] = [];
    for (const person of people) {
      const result = await getOrCreateCourseEnrollment(person.id, course.id);
      if (!result.ok) {
        if (result.alreadyPaid) {
          skipped += 1;
          continue;
        }
        errors.push(`${person.name}: ${result.error}`);
        continue;
      }
      if (result.enrollment.status === "PAID") {
        skipped += 1;
        continue;
      }
      await prisma.enrollment.update({
        where: { id: result.enrollment.id },
        data: {
          status: "PAID",
          paidAt: new Date(),
          paidCents: 0,
          creditAppliedCents: 0,
          paymentMethod: "FREE_ASSIGN",
          purchasedById: admin.id,
          paymentReference: null,
          bankTransferGroupId: null,
          bankTransferApprovedAt: null,
          bankTransferApprovedById: null,
          stripeSessionId: null,
        },
      });
      paidIds.push(result.enrollment.id);
      added += 1;
    }

    if (paidIds.length > 0) {
      await sendCourseEnrollmentConfirmations(paidIds).catch((error) => {
        console.error("Admin-Kursfreigabe Bestätigung", error);
      });
      const { grantBundledPlansForPaidEnrollments } = await import(
        "@/lib/course-bundled-plan"
      );
      await grantBundledPlansForPaidEnrollments(paidIds).catch((error) => {
        console.error("Admin-Kursfreigabe Folgemitgliedschaft", error);
      });
      revalidateEnrollmentViews(course.id);
    }
  } else {
    const plan = await prisma.subscriptionPlan.findUnique({
      where: { id: targetId },
    });
    if (!plan) return { error: "Mitgliedschaft nicht gefunden." };

    for (const person of people) {
      const result = await ensureSubscriptionForGrant(person.id, plan.id);
      if (!result.ok) {
        if ("alreadyActive" in result && result.alreadyActive) {
          skipped += 1;
          continue;
        }
        errors.push(`${person.name}: ${result.error}`);
        continue;
      }
      await activateSubscription(result.subscription.id, {
        paidCents: 0,
        skipPaymentRecord: true,
        paymentMethod: "FREE_ASSIGN",
        purchasedById: admin.id,
      });
      added += 1;
    }
    revalidateSubscriptionViews(plan.id);
  }

  revalidatePath("/admin/mitglieder");
  revalidatePath("/admin/kostenlos-zuweisen");
  revalidatePath("/konto");

  if (added === 0 && errors.length > 0 && skipped === 0) {
    return { error: errors[0] ?? "Hinzufügen fehlgeschlagen." };
  }

  const parts = [
    added === 1
      ? "1 Person kostenlos hinzugefügt."
      : `${added} Personen kostenlos hinzugefügt.`,
  ];
  if (skipped > 0) {
    parts.push(
      skipped === 1
        ? "1 Person war bereits dabei."
        : `${skipped} Personen waren bereits dabei.`,
    );
  }
  if (errors.length > 0) {
    parts.push(`Hinweise: ${errors.slice(0, 3).join(" · ")}`);
  }

  return {
    ok: true,
    added,
    skipped,
    message: parts.join(" "),
  };
}

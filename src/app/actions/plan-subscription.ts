"use server";

import { getCurrentUser } from "@/lib/auth";
import { getOrCreateSubscription } from "@/lib/get-or-create-subscription";
import { resolveMemberIds } from "@/lib/course-enrollment";
import { audienceMismatchReason } from "@/lib/courses-display";
import {
  hasActiveClubMembership,
  shouldShowMembershipNotices,
} from "@/lib/membership";
import {
  invalidPlanAnswers,
  upsertPlanAnswers,
  type PlanAnswerInput,
} from "@/lib/plan-questions";
import { ageFromBirthDate, resolvePlanPrice } from "@/lib/pricing";
import { prisma } from "@/lib/prisma";
import { isPlanPubliclyVisible } from "@/lib/subscriptions";
import { getActionI18n } from "@/lib/i18n/action";

export type PreparePlanSubscriptionState =
  | { error: string }
  | {
      subscriptions: Array<{
        subscriptionId: string;
        userId: string;
        userName: string;
        priceCents: number;
        uploadedKinds: import("@/generated/prisma/client").EnrollmentDocumentKind[];
      }>;
    }
  | null;

export async function preparePlanSubscriptionsAction(
  planId: string,
  memberIds?: string[],
  answers: PlanAnswerInput[] = [],
): Promise<PreparePlanSubscriptionState> {
  const { t } = await getActionI18n();
  const user = await getCurrentUser();
  if (!user) return { error: "Bitte melden Sie sich an." };

  const members = await resolveMemberIds(user.id, memberIds);
  if ("error" in members) return { error: members.error };

  const plan = await prisma.subscriptionPlan.findUnique({
    where: { id: planId },
    include: {
      questions: {
        orderBy: { sortOrder: "asc" },
        include: { options: { select: { id: true } } },
      },
    },
  });
  if (!plan || !isPlanPubliclyVisible(plan)) {
    return { error: "Diese Mitgliedschaft ist nicht verfügbar." };
  }

  const answerError = invalidPlanAnswers({
    questions: plan.questions,
    userIds: members.ids,
    answers,
  });
  if (answerError) return { error: answerError };
  if (answers.length > 0) await upsertPlanAnswers(answers);

  const selectedPeople = await prisma.user.findMany({
    where: { id: { in: members.ids } },
    select: { id: true, name: true, birthDate: true },
  });
  const personById = new Map(selectedPeople.map((person) => [person.id, person]));

  const subscriptions = [];
  for (const memberId of members.ids) {
    const person = personById.get(memberId);
    const mismatch = person
      ? audienceMismatchReason(
          ageFromBirthDate(person.birthDate),
          plan.audienceMinAge,
          plan.audienceMaxAge,
          t,
        )
      : null;
    if (mismatch) {
      return { error: `${person?.name ?? "Diese Person"}: ${mismatch}.` };
    }

    if (
      shouldShowMembershipNotices() &&
      plan.kind !== "MEMBERSHIP" &&
      !(await hasActiveClubMembership(memberId))
    ) {
      return {
        error: `${person?.name ?? "Diese Person"} braucht zuerst die Vereinsmitgliedschaft.`,
      };
    }

    const result = await getOrCreateSubscription(memberId, planId, false);
    if (!result.ok) {
      if ("alreadyActive" in result && result.alreadyActive) continue;
      return { error: result.error };
    }

    await prisma.subscription.update({
      where: { id: result.subscription.id },
      data: { purchasedById: user.id },
    });

    const withDocs = await prisma.subscription.findUnique({
      where: { id: result.subscription.id },
      include: { documents: { select: { kind: true } } },
    });

    const price = resolvePlanPrice(plan, person?.birthDate ?? null);
    subscriptions.push({
      subscriptionId: result.subscription.id,
      userId: memberId,
      userName: person?.name ?? "Mitglied",
      priceCents: price.cents,
      uploadedKinds: withDocs?.documents.map((doc) => doc.kind) ?? [],
    });
  }

  if (subscriptions.length === 0) {
    return { error: "Niemand in der Auswahl kann diese Mitgliedschaft buchen." };
  }

  return { subscriptions };
}

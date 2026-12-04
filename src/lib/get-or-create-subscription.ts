import { expireStalePendingSubscriptions } from "@/lib/expire-pending";
import { prisma } from "@/lib/prisma";
import { findOpenSubscriptionForPlan } from "@/lib/subscription-open";
import { isSubscriptionPeriodValid } from "@/lib/subscriptions";

export async function getOrCreateSubscription(
  userId: string,
  planId: string,
  autoRenew: boolean,
) {
  await expireStalePendingSubscriptions();
  const plan = await prisma.subscriptionPlan.findUnique({ where: { id: planId } });
  if (!plan || !plan.published) {
    return { ok: false as const, error: "Diese Mitgliedschaft ist nicht verfügbar." };
  }

  const open = await findOpenSubscriptionForPlan(userId, planId);
  const existing = open.subscription;

  if (
    existing?.status === "ACTIVE" &&
    (open.currentlyValid || isSubscriptionPeriodValid(existing.periodEnd))
  ) {
    return {
      ok: false as const,
      alreadyActive: true as const,
      error: "Sie haben diese Mitgliedschaft bereits.",
    };
  }

  const consentedAutoRenew = plan.autoRenewOffered && autoRenew;

  // Expired ACTIVE → reopen as PENDING so the user can renew.
  // Clear prior payment fields so a stale BANK_TRANSFER does not look like
  // an open Überweisung in admin lists until the user chooses again.
  if (existing?.status === "ACTIVE") {
    const renewed = await prisma.subscription.update({
      where: { id: existing.id },
      data: {
        status: "PENDING",
        autoRenew: consentedAutoRenew,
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
    return {
      ok: true as const,
      plan,
      subscription: renewed,
    };
  }

  const subscription =
    existing ??
    (await prisma.subscription.create({
      data: {
        userId,
        planId,
        status: "PENDING",
        autoRenew: consentedAutoRenew,
      },
    }));

  if (existing) {
    await prisma.subscription.update({
      where: { id: existing.id },
      data: { autoRenew: consentedAutoRenew },
    });
  }

  return {
    ok: true as const,
    plan,
    subscription: { ...subscription, autoRenew: consentedAutoRenew },
  };
}

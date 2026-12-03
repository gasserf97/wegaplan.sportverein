import { prisma } from "@/lib/prisma";
import { buildMembershipCardData } from "@/lib/membership-card-data";
import { isMailConfigured, mailConfigIssue, sendMail } from "@/lib/mail";
import { resolveConfirmationDelivery } from "@/lib/notification-email";
import {
  clubBrandEmailSignatureHtml,
  clubBrandEmailSignatureText,
  getClubBrand,
} from "@/lib/club-brand";
import { getAppUrl, getPublicAppUrl } from "@/lib/stripe";
import { composeMembershipCardEmail } from "@/lib/membership-card-email";
import { getClubProfile, readClubLogoBytes } from "@/lib/club-profile";

export {
  membershipCardEmailHtml,
  membershipCardEmailText,
} from "@/lib/membership-card-email";

export type MembershipCardSendResult =
  | { sent: true; alreadySent?: boolean }
  | { sent: false; message: string };

const membershipCardInclude = {
  plan: true,
  user: {
    select: {
      name: true,
      email: true,
      birthDate: true,
      managedBy: { select: { name: true, email: true } },
    },
  },
  purchasedBy: { select: { name: true, email: true } },
} as const;

type SubscriptionForCard = NonNullable<
  Awaited<
    ReturnType<
      typeof prisma.subscription.findUnique<{
        where: { id: string };
        include: typeof membershipCardInclude;
      }>
    >
  >
>;

function subscriptionDelivery(subscription: SubscriptionForCard) {
  return resolveConfirmationDelivery({
    memberEmail: subscription.user.email,
    memberName: subscription.user.name,
    purchaserEmail: subscription.purchasedBy?.email,
    purchaserName: subscription.purchasedBy?.name,
    managerEmail: subscription.user.managedBy?.email,
    managerName: subscription.user.managedBy?.name,
  });
}

function cardDataFor(
  subscription: SubscriptionForCard,
  options?: { periodStart?: Date | null; periodEnd?: Date | null },
) {
  return buildMembershipCardData({
    userId: subscription.userId,
    name: subscription.user.name,
    birthDate: subscription.user.birthDate,
    planTitle: subscription.plan.title,
    confirmationTitle: subscription.plan.confirmationTitle,
    periodStart: options?.periodStart ?? subscription.periodStart,
    periodEnd: options?.periodEnd ?? subscription.periodEnd,
    interval: subscription.plan.interval,
  });
}

async function sendMembershipCardGroup(
  rows: Array<{
    subscription: SubscriptionForCard;
    periodStart?: Date | null;
    periodEnd?: Date | null;
    markSent?: boolean;
  }>,
): Promise<MembershipCardSendResult> {
  if (rows.length === 0) {
    return { sent: false, message: "Keine Vereinsmitgliedschaft gefunden." };
  }

  if (!(await isMailConfigured())) {
    const message =
      (await mailConfigIssue()) ??
      "E-Mail-Versand ist nicht konfiguriert (SMTP in Render setzen).";
    console.error(
      "Mitgliedskarte E-Mail",
      rows.map((row) => row.subscription.id).join(","),
      message,
    );
    return { sent: false, message };
  }

  const deliveries = rows.map((row) => ({
    row,
    delivery: subscriptionDelivery(row.subscription),
  }));
  const primary =
    deliveries.find((item) => item.delivery?.isOwnMailbox)?.delivery ??
    deliveries[0]?.delivery;
  if (!primary) {
    const message =
      "Keine gültige Empfänger-E-Mail (ungültig oder .local-Adresse).";
    console.error(
      "Mitgliedskarte E-Mail",
      rows.map((row) => row.subscription.id).join(","),
      message,
    );
    return { sent: false, message };
  }

  const cards = rows.map((row) =>
    cardDataFor(row.subscription, {
      periodStart: row.periodStart,
      periodEnd: row.periodEnd,
    }),
  );
  const brand = await getClubBrand();
  const clubName = brand.name;
  const cardUrl = `${await getAppUrl()}/konto/mitgliedskarte`;
  const signatureText = clubBrandEmailSignatureText(brand);
  const signatureHtml = clubBrandEmailSignatureHtml(brand);
  const logoPath = brand.logoUrl;
  const logoBytes = await readClubLogoBytes();
  const logoMime = (await getClubProfile())?.logoMimeType ?? "";
  const composed = await composeMembershipCardEmail(cards, cardUrl, {
    recipientName: primary.greetingName,
    clubName,
    logoUrl: logoPath ? `${getPublicAppUrl()}${logoPath}` : null,
    logo:
      logoBytes && logoMime
        ? { bytes: logoBytes, mimeType: logoMime }
        : null,
    signatureHtml,
    signatureText,
    colors: {
      start: brand.colorCardStart,
      mid: brand.colorCardMid,
      end: brand.colorCardEnd,
      link: brand.colorPrimary,
    },
  });
  const names = [...new Set(cards.map((card) => card.name))].join(", ");
  const cardClubLabel = cards.find((card) => card.clubName.trim())?.clubName.trim();
  const subjectClub = cardClubLabel || clubName;
  const subject = `${
    cards.length > 1
      ? `Vereinsmitgliedschaften für ${names}`
      : `Vereinsmitgliedschaft für ${names}`
  }${subjectClub ? ` – ${subjectClub}` : ""}`;

  try {
    const result = await sendMail({
      to: primary.email,
      subject,
      html: composed.html,
      text: composed.text,
      attachments: composed.attachments,
    });
    if (!result.sent) {
      console.error("Mitgliedskarte E-Mail an", primary.email, result.message);
      return { sent: false, message: result.message };
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unbekannter Versandfehler.";
    console.error("Mitgliedskarte E-Mail an", primary.email, error);
    return { sent: false, message };
  }

  const sentAt = new Date();
  for (const row of rows) {
    if (row.markSent === false) continue;
    await prisma.subscription.update({
      where: { id: row.subscription.id },
      data: { membershipCardSentAt: sentAt },
    });
  }
  return { sent: true };
}

export async function sendMembershipCardForSubscription(
  subscriptionId: string,
  options?: {
    force?: boolean;
    periodStart?: Date | null;
    periodEnd?: Date | null;
    markSent?: boolean;
  },
): Promise<MembershipCardSendResult> {
  const subscription = await prisma.subscription.findUnique({
    where: { id: subscriptionId },
    include: membershipCardInclude,
  });

  if (!subscription || subscription.plan.kind !== "MEMBERSHIP") {
    return { sent: false, message: "Keine Vereinsmitgliedschaft gefunden." };
  }

  if (subscription.membershipCardSentAt && !options?.force) {
    return { sent: true, alreadySent: true };
  }

  return sendMembershipCardGroup([
    {
      subscription,
      periodStart: options?.periodStart,
      periodEnd: options?.periodEnd,
      markSent: options?.markSent,
    },
  ]);
}

export type MembershipCardTarget = {
  subscriptionId: string;
  periodStart?: Date | null;
  periodEnd?: Date | null;
  force?: boolean;
};

/**
 * Mitgliedskarten pro Empfänger-Postfach bündeln:
 * – eigenes Konto → eigene Mail
 * – Kind ohne E-Mail → Karten gemeinsam an Mutter/Käufer
 */
export async function sendMembershipCardsForSubscriptions(
  targets: MembershipCardTarget[],
): Promise<void> {
  const unique = [
    ...new Map(targets.map((item) => [item.subscriptionId, item])).values(),
  ];
  if (unique.length === 0) return;

  const subscriptions = await prisma.subscription.findMany({
    where: {
      id: { in: unique.map((item) => item.subscriptionId) },
      plan: { kind: "MEMBERSHIP" },
    },
    include: membershipCardInclude,
  });
  const byId = new Map(subscriptions.map((item) => [item.id, item]));

  const groups = new Map<
    string,
    Array<{
      subscription: SubscriptionForCard;
      periodStart?: Date | null;
      periodEnd?: Date | null;
      markSent?: boolean;
    }>
  >();

  for (const target of unique) {
    const subscription = byId.get(target.subscriptionId);
    if (!subscription) continue;
    if (subscription.membershipCardSentAt && !target.force) {
      console.info("Mitgliedskarte bereits gesendet", subscription.id);
      continue;
    }
    const delivery = subscriptionDelivery(subscription);
    if (!delivery) {
      console.error(
        "Mitgliedskarte E-Mail",
        subscription.id,
        "Keine gültige Empfänger-E-Mail (ungültig oder .local-Adresse).",
      );
      continue;
    }
    const list = groups.get(delivery.email) ?? [];
    list.push({
      subscription,
      periodStart: target.periodStart,
      periodEnd: target.periodEnd,
    });
    groups.set(delivery.email, list);
  }

  for (const [, group] of groups) {
    try {
      const result = await sendMembershipCardGroup(group);
      if (!result.sent) {
        console.error(
          "Mitgliedskarte E-Mail",
          group.map((row) => row.subscription.id).join(","),
          result.message,
        );
      }
    } catch (error) {
      console.error(
        "Mitgliedskarte E-Mail",
        group.map((row) => row.subscription.id).join(","),
        error,
      );
    }
  }
}

import {
  clubBrandEmailSignatureHtml,
  clubBrandEmailSignatureText,
  getClubBrand,
  type ClubBrand,
} from "@/lib/club-brand";
import {
  CLUB_SAMPLE_MAIL_NOTICE,
  CLUB_SAMPLE_MAIL_TO,
  CLUB_SAMPLE_MEMBER_NAME,
  clubSampleConfirmationLetterInput,
  clubSampleConfirmationSubject,
  clubSampleMembershipCardData,
  clubSampleMembershipCardSubject,
} from "@/lib/club-sample-mails-shared";
import { composeMembershipCardEmail } from "@/lib/membership-card-email";
import { getClubProfile, readClubLogoBytes } from "@/lib/club-profile";
import { isMailConfigured, mailConfigIssue, sendMail } from "@/lib/mail";
import {
  buildCourseConfirmationMailCopy,
  buildCoursePaymentConfirmationPdf,
  confirmationPdfFilename,
} from "@/lib/payment-confirmation-pdf";
import { clubPublicUrl, requestHostHeader } from "@/lib/tenant";

export type ClubSampleSendPart =
  | { sent: true }
  | { sent: false; message: string };

export type ClubSampleSendResult = {
  card: ClubSampleSendPart;
  confirmation: ClubSampleSendPart;
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function clubPublicBase(slug: string) {
  const host = await requestHostHeader().catch(() => "");
  return clubPublicUrl(slug, host);
}

async function sendPart(
  options: Parameters<typeof sendMail>[0],
  logLabel: string,
): Promise<ClubSampleSendPart> {
  try {
    const result = await sendMail(options);
    if (!result.sent) {
      console.error(logLabel, CLUB_SAMPLE_MAIL_TO, result.message);
      return { sent: false, message: result.message };
    }
    console.info(logLabel, "an", CLUB_SAMPLE_MAIL_TO, result.messageId ?? "ok");
    return { sent: true };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unbekannter Versandfehler.";
    console.error(logLabel, CLUB_SAMPLE_MAIL_TO, error);
    return { sent: false, message };
  }
}

async function sendSampleMembershipCard(
  slug: string,
  brand: ClubBrand,
): Promise<ClubSampleSendPart> {
  const card = clubSampleMembershipCardData({
    clubName: brand.name,
    year: new Date().getFullYear(),
  });
  const base = await clubPublicBase(slug);
  const cardUrl = `${base}/konto/mitgliedskarte`;
  const logoUrl = brand.logoUrl ? `${base}${brand.logoUrl}` : null;
  const logoBytes = await readClubLogoBytes();
  const logoMime = (await getClubProfile())?.logoMimeType ?? "";
  const composed = await composeMembershipCardEmail(card, cardUrl, {
    recipientName: CLUB_SAMPLE_MEMBER_NAME,
    intro: `${CLUB_SAMPLE_MAIL_NOTICE} So sieht der Versand nach einer bezahlten Vereinsmitgliedschaft aus:`,
    clubName: brand.name,
    logoUrl,
    logo:
      logoBytes && logoMime
        ? { bytes: logoBytes, mimeType: logoMime }
        : null,
    signatureHtml: clubBrandEmailSignatureHtml(brand),
    signatureText: clubBrandEmailSignatureText(brand),
    colors: {
      start: brand.colorCardStart,
      mid: brand.colorCardMid,
      end: brand.colorCardEnd,
      link: brand.colorPrimary,
    },
  });

  return sendPart(
    {
      to: CLUB_SAMPLE_MAIL_TO,
      subject: clubSampleMembershipCardSubject(brand.name),
      html: composed.html,
      text: `${CLUB_SAMPLE_MAIL_NOTICE}\n\n${composed.text}`,
      attachments: composed.attachments,
    },
    "Beispiel-Mitgliedskarte",
  );
}

async function sendSamplePaymentConfirmation(): Promise<ClubSampleSendPart> {
  const letter = clubSampleConfirmationLetterInput();
  const pdf = await buildCoursePaymentConfirmationPdf(letter);
  const items = [
    { memberName: letter.memberName, courseTitle: letter.courseTitle },
  ];
  const copy = await buildCourseConfirmationMailCopy({
    recipientName: CLUB_SAMPLE_MEMBER_NAME,
    items,
    context: "course",
  });
  const notice = escapeHtml(CLUB_SAMPLE_MAIL_NOTICE);
  const html = copy.html.replace(
    '<body style="margin:0;padding:0;background:#ffffff;">',
    `<body style="margin:0;padding:0;background:#ffffff;"><p style="margin:0;padding:16px 20px 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#666666;">${notice}</p>`,
  );

  return sendPart(
    {
      to: CLUB_SAMPLE_MAIL_TO,
      subject: clubSampleConfirmationSubject(),
      html,
      text: `${CLUB_SAMPLE_MAIL_NOTICE}\n\n${copy.text}`,
      attachments: [
        {
          filename: confirmationPdfFilename(
            letter.courseTitle,
            letter.memberName,
          ),
          content: pdf,
          contentType: "application/pdf",
        },
      ],
    },
    "Beispiel-Einzahlungsbestätigung",
  );
}

/** Sendet Beispiel-Mitgliedskarte und Beispiel-Einzahlungsbestätigung. Club-Kontext nötig. */
export async function sendClubSampleMails(
  slug: string,
): Promise<ClubSampleSendResult> {
  if (!(await isMailConfigured())) {
    const message =
      (await mailConfigIssue()) ?? "E-Mail-Versand ist nicht konfiguriert.";
    const failed: ClubSampleSendPart = { sent: false, message };
    return { card: failed, confirmation: failed };
  }

  const brand = await getClubBrand();
  const card = await sendSampleMembershipCard(slug, brand);
  const confirmation = await sendSamplePaymentConfirmation();
  return { card, confirmation };
}

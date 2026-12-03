import { ASC_LAJEN } from "@/lib/brand";
import { formatBirthDate } from "@/lib/format";
import type { MailAttachment } from "@/lib/mail";
import {
  membershipCardClubHeading,
  validityLabel,
  type MembershipCardData,
} from "@/lib/membership-card-data";
import {
  renderMembershipCardPng,
  type MembershipCardImageColors,
  type MembershipCardLogo,
} from "@/lib/membership-card-image";

export type MembershipCardEmailColors = {
  start: string;
  mid: string;
  end: string;
  link: string;
};

const DEFAULT_CARD_COLORS: MembershipCardEmailColors = {
  start: ASC_LAJEN.red,
  mid: ASC_LAJEN.navy,
  end: ASC_LAJEN.green,
  link: ASC_LAJEN.teal,
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function cardGradient(colors: MembershipCardEmailColors) {
  return `linear-gradient(160deg, ${colors.start} 0%, ${colors.mid} 55%, ${colors.end} 100%)`;
}

function membershipCardTableHtml(
  data: MembershipCardData,
  clubName: string,
  colors: MembershipCardEmailColors,
  logoUrl: string | null,
) {
  const name = escapeHtml(data.name);
  const memberNo = escapeHtml(data.memberNo);
  const plan = escapeHtml(data.planTitle);
  const valid = escapeHtml(
    validityLabel(data.periodStart, data.periodEnd, data.interval).replace(
      /^gültig/,
      "Gültig",
    ),
  );
  const born = escapeHtml(formatBirthDate(data.birthDate));
  const heading = membershipCardClubHeading(data, clubName);
  const cardBg = colors.mid;
  const gradient = cardGradient(colors);
  const logoCell = logoUrl
    ? `<td width="48" align="right" valign="top" style="width:48px;vertical-align:top;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="42" bgcolor="#ffffff" style="width:42px;background-color:#ffffff;border-radius:6px;">
                <tr>
                  <td align="center" valign="middle" bgcolor="#ffffff" style="padding:4px;background-color:#ffffff;">
                    <img src="${escapeHtml(logoUrl)}" width="34" height="34" alt="" style="display:block;width:34px;height:34px;border:0;" />
                  </td>
                </tr>
              </table>
            </td>`
    : "";

  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="380" bgcolor="${cardBg}" style="width:380px;max-width:100%;margin:0 0 16px;border-collapse:separate;border-spacing:0;border-radius:16px;overflow:hidden;background-color:${cardBg};background-image:${gradient};">
    <tr>
      <td bgcolor="${cardBg}" style="padding:20px 20px 12px 20px;background-color:${cardBg};background-image:${gradient};">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;">
          <tr>
            <td style="vertical-align:top;padding-right:12px;">
              ${
                heading
                  ? `<p style="margin:0;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#ffffff;font-weight:bold;">${escapeHtml(heading)}</p>`
                  : ""
              }
              <p style="margin:${heading ? "6px" : "0"} 0 0;font-size:20px;font-weight:bold;line-height:1.25;color:#ffffff;">${escapeHtml(data.cardTitle)}</p>
            </td>
            ${logoCell}
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td bgcolor="${cardBg}" style="padding:0 12px 12px 12px;background-color:${cardBg};">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="#ffffff" style="width:100%;background-color:#ffffff;border-radius:12px;">
          <tr>
            <td bgcolor="#ffffff" style="padding:16px 20px;background-color:#ffffff;">
              <p style="margin:0;font-size:20px;font-weight:bold;color:${colors.mid};">${name}</p>
              <p style="margin:8px 0 0;font-size:13px;color:#666666;">Nr. ${memberNo} · geb. ${born}</p>
              <p style="margin:16px 0 0;font-size:14px;font-weight:bold;color:${colors.end};">${plan}</p>
              <p style="margin:6px 0 0;font-size:13px;font-weight:bold;color:#151515;">${valid}</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>`;
}

function membershipCardBlockText(data: MembershipCardData) {
  return [
    data.clubName.trim(),
    data.cardTitle,
    data.name,
    `Nr. ${data.memberNo}`,
    `geboren ${formatBirthDate(data.birthDate)}`,
    data.planTitle,
    validityLabel(data.periodStart, data.periodEnd, data.interval).replace(
      /^gültig/,
      "Gültig",
    ),
  ]
    .filter((line) => line.trim().length > 0)
    .join("\n");
}

export type MembershipCardEmailImage = {
  cid: string;
  width: number;
  height: number;
  alt: string;
};

function membershipCardImageHtml(image: MembershipCardEmailImage) {
  return `<img src="cid:${escapeHtml(image.cid)}" width="${image.width}" height="${image.height}" alt="${escapeHtml(image.alt)}" style="display:block;width:${image.width}px;max-width:100%;height:auto;border:0;margin:0 0 16px;" />`;
}

export function membershipCardEmailHtml(
  cards: MembershipCardData | MembershipCardData[],
  cardUrl: string,
  options?: {
    recipientName?: string;
    intro?: string;
    clubName?: string;
    logoUrl?: string | null;
    signatureHtml?: string;
    colors?: MembershipCardEmailColors;
    cardImages?: MembershipCardEmailImage[];
  },
) {
  const clubName = options?.clubName?.trim() || "Sportverein";
  const colors = options?.colors ?? DEFAULT_CARD_COLORS;
  const logoUrl = options?.logoUrl?.trim() || null;
  const list = Array.isArray(cards) ? cards : [cards];
  const greetingName = escapeHtml(
    options?.recipientName?.trim() || list[0]?.name || "",
  );
  const plural = list.length > 1;
  const introText =
    options?.intro ??
    (plural
      ? "die Vereinsmitgliedschaften sind bezahlt. Hier sind die digitalen Mitgliedskarten:"
      : "die Vereinsmitgliedschaft ist bezahlt. Hier ist Ihre digitale Mitgliedskarte:");
  const cardsHtml =
    options?.cardImages?.length === list.length
      ? options.cardImages.map(membershipCardImageHtml).join("\n")
      : list
          .map((data) => membershipCardTableHtml(data, clubName, colors, logoUrl))
          .join("\n");

  return `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Mitgliedskarte</title>
</head>
<body bgcolor="#ffffff" style="margin:0;padding:0;background-color:#ffffff;font-family:Arial,Helvetica,sans-serif;color:#151515;">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="#ffffff" style="width:100%;background-color:#ffffff;">
    <tr>
      <td style="padding:24px 20px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#151515;">
        <p style="margin:0 0 16px;font-size:16px;">Guten Tag ${greetingName},</p>
        <p style="margin:0 0 20px;font-size:15px;line-height:1.5;">
          ${escapeHtml(introText)}
        </p>
        ${cardsHtml}
        <p style="margin:20px 0 0;font-size:14px;">
          Karte${plural ? "n" : ""} im Konto öffnen oder drucken:<br />
          <a href="${escapeHtml(cardUrl)}" style="color:${colors.link};">${escapeHtml(cardUrl)}</a>
        </p>
        ${options?.signatureHtml ?? (clubName.trim() ? `<p style="margin:16px 0 0;font-size:13px;color:#666;">${escapeHtml(clubName)}</p>` : "")}
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function composeMembershipCardEmail(
  cards: MembershipCardData | MembershipCardData[],
  cardUrl: string,
  options: {
    recipientName?: string;
    intro?: string;
    clubName?: string;
    logoUrl?: string | null;
    logo?: MembershipCardLogo | null;
    signatureHtml?: string;
    signatureText?: string;
    colors: MembershipCardEmailColors;
  },
): Promise<{ html: string; text: string; attachments: MailAttachment[] }> {
  const list = Array.isArray(cards) ? cards : [cards];
  const colors: MembershipCardEmailColors = options.colors;
  const imageColors: MembershipCardImageColors = {
    start: colors.start,
    mid: colors.mid,
    end: colors.end,
  };
  const rendered = await Promise.all(
    list.map(async (data, index) => {
      try {
        const image = await renderMembershipCardPng(data, {
          clubName: options.clubName,
          colors: imageColors,
          logo: options.logo,
        });
        const cid = `membership-card-${index}`;
        return {
          image,
          cid,
          alt: membershipCardBlockText(data),
        };
      } catch (error) {
        console.error("Mitgliedskarte PNG", error);
        return null;
      }
    }),
  );
  const images = rendered.filter(
    (item): item is NonNullable<(typeof rendered)[number]> => item != null,
  );
  const allOk = images.length === list.length;
  const attachments: MailAttachment[] = allOk
    ? images.map((item) => ({
        filename: `mitgliedskarte-${item.cid}.png`,
        content: item.image.png,
        contentType: "image/png",
        cid: item.cid,
      }))
    : [];
  const cardImages = allOk
    ? images.map((item) => ({
        cid: item.cid,
        width: item.image.displayWidth,
        height: item.image.displayHeight,
        alt: item.alt,
      }))
    : undefined;

  return {
    html: membershipCardEmailHtml(list, cardUrl, {
      recipientName: options.recipientName,
      intro: options.intro,
      clubName: options.clubName,
      logoUrl: options.logoUrl,
      signatureHtml: options.signatureHtml,
      colors,
      cardImages,
    }),
    text: membershipCardEmailText(list, cardUrl, {
      recipientName: options.recipientName,
      clubName: options.clubName,
      signatureText: options.signatureText,
    }),
    attachments,
  };
}

export function membershipCardEmailText(
  cards: MembershipCardData | MembershipCardData[],
  cardUrl: string,
  options?: {
    recipientName?: string;
    clubName?: string;
    signatureText?: string;
  },
) {
  const clubName = options?.clubName?.trim() || "Sportverein";
  const list = Array.isArray(cards) ? cards : [cards];
  const greetingName = options?.recipientName?.trim() || list[0]?.name || "";
  const plural = list.length > 1;
  const intro = plural
    ? "die Vereinsmitgliedschaften sind bezahlt. Ihre Mitgliedskarten:"
    : "die Vereinsmitgliedschaft ist bezahlt. Ihre Mitgliedskarte:";

  return `Guten Tag ${greetingName},

${intro}

${list.map((data) => membershipCardBlockText(data)).join("\n\n---\n\n")}

Karte${plural ? "n" : ""} öffnen: ${cardUrl}

${options?.signatureText ?? clubName}`;
}

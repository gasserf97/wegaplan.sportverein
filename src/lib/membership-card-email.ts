import { ASC_LAJEN } from "@/lib/brand";
import { formatBirthDate } from "@/lib/format";
import {
  validityLabel,
  type MembershipCardData,
} from "@/lib/membership-card-data";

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
  const heading =
    data.clubName.trim() || clubName.trim()
      ? escapeHtml(data.clubName.trim() || clubName)
      : "";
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
                  ? `<p style="margin:0;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#ffffff;font-weight:bold;">${heading}</p>`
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
        ${list.map((data) => membershipCardTableHtml(data, clubName, colors, logoUrl)).join("\n")}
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

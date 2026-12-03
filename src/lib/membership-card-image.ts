import path from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { formatBirthDate } from "@/lib/format";
import {
  membershipCardClubHeading,
  validityLabel,
  type MembershipCardData,
} from "@/lib/membership-card-data";

/** Entspricht `maxWidth: 380` der App-Karte. */
export const MEMBERSHIP_CARD_IMAGE_WIDTH = 380;
const SCALE = 2;

const PAD_X = 20;
const PAD_TOP = 20;
const PAD_HEADER_BOTTOM = 12;
const INNER_MX = 12;
const INNER_MB = 12;
const INNER_PX = 20;
const INNER_PY = 16;
const LOGO = 40;
const LOGO_PAD = 4;
const LOGO_BOX = LOGO + LOGO_PAD * 2;
const GAP = 12;
const RADIUS_CARD = 14.4;
const RADIUS_INNER = 11.2;
const RADIUS_LOGO = 6.4;

export type MembershipCardImageColors = {
  start: string;
  mid: string;
  end: string;
};

export type MembershipCardLogo = {
  bytes: Buffer;
  mimeType: string;
};

export type MembershipCardPng = {
  png: Buffer;
  width: number;
  height: number;
  displayWidth: number;
  displayHeight: number;
};

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapText(text: string, fontSize: number, maxWidth: number, uppercase = false) {
  const source = uppercase ? text.toLocaleUpperCase("de-DE") : text;
  const factor = uppercase ? 0.72 : 0.58;
  const words = source.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length * fontSize * factor <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

function imageSize(bytes: Buffer): { width: number; height: number } | null {
  if (bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50) {
    return {
      width: bytes.readUInt32BE(16),
      height: bytes.readUInt32BE(20),
    };
  }
  if (bytes.length > 10 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) break;
      const marker = bytes[offset + 1];
      const size = bytes.readUInt16BE(offset + 2);
      if (marker === 0xc0 || marker === 0xc2) {
        return {
          height: bytes.readUInt16BE(offset + 5),
          width: bytes.readUInt16BE(offset + 7),
        };
      }
      offset += 2 + size;
    }
  }
  return null;
}

function logoHref(logo: MembershipCardLogo) {
  const mime =
    logo.mimeType === "image/jpeg" || logo.mimeType === "image/jpg"
      ? "image/jpeg"
      : logo.mimeType === "image/webp"
        ? "image/webp"
        : "image/png";
  return `data:${mime};base64,${logo.bytes.toString("base64")}`;
}

function logoSvg(logo: MembershipCardLogo | null | undefined, x: number, y: number) {
  if (!logo?.bytes.length) return "";
  const natural = imageSize(logo.bytes) ?? { width: LOGO, height: LOGO };
  const fit = Math.min(LOGO / natural.width, LOGO / natural.height);
  const w = Math.max(1, natural.width * fit);
  const h = Math.max(1, natural.height * fit);
  const ix = x + LOGO_PAD + (LOGO - w) / 2;
  const iy = y + LOGO_PAD + (LOGO - h) / 2;
  return `<rect x="${x}" y="${y}" width="${LOGO_BOX}" height="${LOGO_BOX}" rx="${RADIUS_LOGO}" fill="#ffffff"/>
    <image href="${logoHref(logo)}" x="${ix}" y="${iy}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet"/>`;
}

export function membershipCardSvg(
  data: MembershipCardData,
  options: {
    clubName?: string;
    colors: MembershipCardImageColors;
    logo?: MembershipCardLogo | null;
  },
) {
  const heading = membershipCardClubHeading(data, options.clubName);
  const valid = validityLabel(
    data.periodStart,
    data.periodEnd,
    data.interval,
  ).replace(/^gültig/, "Gültig");
  const hasLogo = Boolean(options.logo?.bytes.length);
  const headerTextWidth =
    MEMBERSHIP_CARD_IMAGE_WIDTH -
    PAD_X * 2 -
    (hasLogo ? LOGO_BOX + GAP : 0);
  const clubLines = heading
    ? wrapText(heading, 11, headerTextWidth, true)
    : [];
  const titleLines = wrapText(data.cardTitle, 24, headerTextWidth);
  const nameWidth =
    MEMBERSHIP_CARD_IMAGE_WIDTH - INNER_MX * 2 - INNER_PX * 2;
  const nameLines = wrapText(data.name, 20, nameWidth);
  const planLines = wrapText(data.planTitle, 14, nameWidth);

  const clubBlock = clubLines.length ? clubLines.length * 14 : 0;
  const titleTop = clubLines.length ? clubBlock + 4 : 0;
  const titleBlock = titleLines.length * 30;
  const headerInner = Math.max(
    hasLogo ? LOGO_BOX : 0,
    titleTop + titleBlock,
  );
  const headerH = PAD_TOP + headerInner + PAD_HEADER_BOTTOM;
  const innerY = headerH;
  const innerW = MEMBERSHIP_CARD_IMAGE_WIDTH - INNER_MX * 2;
  const logoX = MEMBERSHIP_CARD_IMAGE_WIDTH - PAD_X - LOGO_BOX;
  const textX = INNER_MX + INNER_PX;

  const clubSvg = clubLines
    .map(
      (line, index) =>
        `<text x="${PAD_X}" y="${PAD_TOP + index * 14}" font-family="Montserrat" font-weight="600" font-size="11" letter-spacing="1.98" fill="#ffffff" fill-opacity="0.9" dominant-baseline="hanging">${escapeXml(line)}</text>`,
    )
    .join("");
  const titleSvg = titleLines
    .map(
      (line, index) =>
        `<text x="${PAD_X}" y="${PAD_TOP + titleTop + index * 30}" font-family="Montserrat" font-weight="700" font-size="24" fill="#ffffff" dominant-baseline="hanging">${escapeXml(line)}</text>`,
    )
    .join("");
  let textY = innerY + INNER_PY;
  const nameSvg = nameLines
    .map((line, index) => {
      const node = `<text x="${textX}" y="${textY + index * 28}" font-family="Montserrat" font-weight="500" font-size="20" fill="${options.colors.mid}" dominant-baseline="hanging">${escapeXml(line)}</text>`;
      return node;
    })
    .join("");
  textY += nameLines.length * 28 + 4;
  const meta = `Nr. ${data.memberNo} · geb. ${formatBirthDate(data.birthDate)}`;
  const metaSvg = `<text x="${textX}" y="${textY}" font-family="Montserrat" font-weight="500" font-size="14" fill="#666666" dominant-baseline="hanging">${escapeXml(meta)}</text>`;
  textY += 20 + 12;
  const planSvg = planLines
    .map(
      (line, index) =>
        `<text x="${textX}" y="${textY + index * 20}" font-family="Montserrat" font-weight="600" font-size="14" fill="${options.colors.end}" dominant-baseline="hanging">${escapeXml(line)}</text>`,
    )
    .join("");
  textY += planLines.length * 20 + 4;
  const validSvg = `<text x="${textX}" y="${textY}" font-family="Montserrat" font-weight="500" font-size="14" fill="#151515" dominant-baseline="hanging">${escapeXml(valid)}</text>`;
  const innerH = textY + 14 + INNER_PY - innerY;
  const height = headerH + innerH + INNER_MB;

  return {
    height,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${MEMBERSHIP_CARD_IMAGE_WIDTH}" height="${height}" viewBox="0 0 ${MEMBERSHIP_CARD_IMAGE_WIDTH} ${height}">
  <defs>
    <linearGradient id="cardGrad" x1="32.9%" y1="3%" x2="67.1%" y2="97%">
      <stop offset="0%" stop-color="${escapeXml(options.colors.start)}"/>
      <stop offset="55%" stop-color="${escapeXml(options.colors.mid)}"/>
      <stop offset="100%" stop-color="${escapeXml(options.colors.end)}"/>
    </linearGradient>
  </defs>
  <rect width="${MEMBERSHIP_CARD_IMAGE_WIDTH}" height="${height}" rx="${RADIUS_CARD}" fill="url(#cardGrad)"/>
  ${clubSvg}
  ${titleSvg}
  ${logoSvg(options.logo, logoX, PAD_TOP)}
  <rect x="${INNER_MX}" y="${innerY}" width="${innerW}" height="${innerH}" rx="${RADIUS_INNER}" fill="#ffffff"/>
  ${nameSvg}
  ${metaSvg}
  ${planSvg}
  ${validSvg}
</svg>`,
  };
}

const FONT_DIR = path.join(process.cwd(), "src/lib/fonts");

export async function renderMembershipCardPng(
  data: MembershipCardData,
  options: {
    clubName?: string;
    colors: MembershipCardImageColors;
    logo?: MembershipCardLogo | null;
  },
): Promise<MembershipCardPng> {
  const { svg, height } = membershipCardSvg(data, options);
  const resvg = new Resvg(svg, {
    fitTo: { mode: "zoom", value: SCALE },
    font: {
      fontFiles: [
        path.join(FONT_DIR, "Montserrat-Bold.ttf"),
        path.join(FONT_DIR, "Montserrat-SemiBold.ttf"),
        path.join(FONT_DIR, "Montserrat-Medium.ttf"),
      ],
      defaultFontFamily: "Montserrat",
      sansSerifFamily: "Montserrat",
      loadSystemFonts: false,
    },
  });
  const png = Buffer.from(resvg.render().asPng());
  return {
    png,
    width: MEMBERSHIP_CARD_IMAGE_WIDTH * SCALE,
    height: Math.round(height * SCALE),
    displayWidth: MEMBERSHIP_CARD_IMAGE_WIDTH,
    displayHeight: Math.round(height),
  };
}

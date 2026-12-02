import { cache } from "react";
import { ASC_CLUB, ASC_LAJEN } from "@/lib/brand";
import {
  DEFAULT_PAYMENT_CONFIRMATION_LEGAL_NOTES,
  DEFAULT_PAYMENT_CONFIRMATION_TITLE,
  isHexColorValue,
  type ClubBrand,
} from "@/lib/club-brand-shared";
import { getCurrentClubRecord } from "@/lib/club-settings";
import { clubLogoUrl, clubStampUrl } from "@/lib/club-profile";
import { isLegacyClub } from "@/lib/tenant";

export type { ClubBrand } from "@/lib/club-brand-shared";
export {
  DEFAULT_PAYMENT_CONFIRMATION_LEGAL_NOTES,
  DEFAULT_PAYMENT_CONFIRMATION_TITLE,
  isHexColor,
} from "@/lib/club-brand-shared";

type BrandSettings = {
  letterName: string;
  namePrimary: string;
  nameSecondary: string;
  president: string;
  street: string;
  postalCode: string;
  city: string;
  province: string;
  taxId: string;
  vatId: string;
  legalForm: string;
  tennisClubName: string;
  paymentConfirmationTitle: string;
  paymentConfirmationTaxNotice: string;
  paymentConfirmationLegalNotes: string;
  colorPrimary: string;
  colorCardStart: string;
  colorCardMid: string;
  colorCardEnd: string;
  logoStorageKey: string;
  stampStorageKey: string;
};

function stored(value: string | null | undefined) {
  return value?.trim() ?? "";
}

function text(value: string | null | undefined, fallback: string) {
  return stored(value) || fallback;
}

export function resolveClubBrand(
  club: { name: string; slug: string; settings: BrandSettings | null } | null,
): ClubBrand {
  const legacy = Boolean(club && isLegacyClub(club.slug));
  const settings = club?.settings ?? null;
  const clubName = stored(club?.name) || "Sportverein";
  const historic = legacy ? ASC_CLUB : null;
  const name = text(settings?.letterName, historic?.name ?? clubName);

  return {
    legacy,
    name,
    namePrimary: text(settings?.namePrimary, historic?.namePrimary ?? name),
    nameSecondary: text(settings?.nameSecondary, historic?.nameSecondary ?? ""),
    president: text(settings?.president, historic?.president ?? ""),
    street: text(settings?.street, historic?.street ?? ""),
    postalCode: text(settings?.postalCode, historic?.postalCode ?? ""),
    city: text(settings?.city, historic?.city ?? ""),
    province: text(settings?.province, historic?.province ?? ""),
    taxId: text(settings?.taxId, historic?.taxId ?? ""),
    vatId: text(settings?.vatId, historic?.vatId ?? ""),
    legalForm: stored(settings?.legalForm),
    tennisClubName: text(settings?.tennisClubName, historic?.tennisClubName ?? name),
    paymentConfirmationTitle: stored(settings?.paymentConfirmationTitle),
    paymentConfirmationTaxNotice: stored(
      settings?.paymentConfirmationTaxNotice,
    ),
    paymentConfirmationLegalNotes: stored(
      settings?.paymentConfirmationLegalNotes,
    ),
    colorPrimary: isHexColorValue(settings?.colorPrimary, ASC_LAJEN.red),
    colorCardStart: isHexColorValue(settings?.colorCardStart, ASC_LAJEN.red),
    colorCardMid: isHexColorValue(settings?.colorCardMid, ASC_LAJEN.navy),
    colorCardEnd: isHexColorValue(settings?.colorCardEnd, ASC_LAJEN.green),
    logoUrl: clubLogoUrl(settings),
    stampUrl: clubStampUrl(settings),
  };
}

export function paymentConfirmationTitle(brand: ClubBrand) {
  return brand.paymentConfirmationTitle || DEFAULT_PAYMENT_CONFIRMATION_TITLE;
}

export function paymentConfirmationLegalNotes(brand: ClubBrand) {
  const lines = brand.paymentConfirmationLegalNotes
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  return lines.length > 0
    ? lines
    : [...DEFAULT_PAYMENT_CONFIRMATION_LEGAL_NOTES];
}

export function clubBrandAddressLine(brand: ClubBrand) {
  return [brand.street, [brand.postalCode, brand.city].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(", ");
}

/** Wie in der Einzahlungsbestätigungs-Mail: Name, Straße, PLZ Ort, Steuernummer. */
export function clubBrandEmailSignatureLines(brand: ClubBrand) {
  return [
    brand.name,
    brand.street,
    [brand.postalCode, brand.city].filter(Boolean).join(" "),
    brand.taxId ? `Steuernummer ${brand.taxId}` : "",
  ].filter(Boolean);
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function clubBrandEmailSignatureText(
  brand: ClubBrand,
  greeting = "Mit freundlichen Grüßen",
) {
  return [greeting, ...clubBrandEmailSignatureLines(brand)].join("\n");
}

export function clubBrandEmailSignatureHtml(
  brand: ClubBrand,
  greeting = "Mit freundlichen Grüßen",
) {
  const lines = clubBrandEmailSignatureLines(brand);
  return [
    `<p style="margin:0 0 24px;">${escapeHtml(greeting)}<br />${escapeHtml(brand.name)}</p>`,
    `<p style="margin:0;font-size:13px;line-height:1.45;color:#555555;">${lines
      .map((line) => escapeHtml(line))
      .join("<br />")}</p>`,
  ].join("");
}

export const getClubBrand = cache(async () => {
  const club = await getCurrentClubRecord();
  return resolveClubBrand(club);
});

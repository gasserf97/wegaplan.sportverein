import { cache } from "react";
import { ASC_LAJEN } from "@/lib/brand";
import {
  isHexColorValue,
  paymentConfirmationLegalNotesFor,
  paymentConfirmationTitleFor,
  type ClubBrand,
} from "@/lib/club-brand-shared";
import { getCurrentClubRecord } from "@/lib/club-settings";
import { clubLogoUrl, clubStampUrl } from "@/lib/club-profile";

export type { ClubBrand } from "@/lib/club-brand-shared";
export {
  DEFAULT_PAYMENT_CONFIRMATION_LEGAL_NOTES,
  DEFAULT_PAYMENT_CONFIRMATION_TITLE,
  isHexColor,
  paymentConfirmationCopyFor,
  paymentConfirmationScopeApplies,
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
  paymentConfirmationTitleAppliesToAll: boolean;
  paymentConfirmationTitleCourseIds: string[];
  paymentConfirmationTitlePlanIds: string[];
  paymentConfirmationTaxNoticeAppliesToAll: boolean;
  paymentConfirmationTaxNoticeCourseIds: string[];
  paymentConfirmationTaxNoticePlanIds: string[];
  paymentConfirmationLegalNotesAppliesToAll: boolean;
  paymentConfirmationLegalNotesCourseIds: string[];
  paymentConfirmationLegalNotesPlanIds: string[];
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
  const settings = club?.settings ?? null;
  const clubName = stored(club?.name) || "Sportverein";
  const name = text(settings?.letterName, clubName);

  return {
    name,
    namePrimary: text(settings?.namePrimary, name),
    nameSecondary: stored(settings?.nameSecondary),
    president: stored(settings?.president),
    street: stored(settings?.street),
    postalCode: stored(settings?.postalCode),
    city: stored(settings?.city),
    province: stored(settings?.province),
    taxId: stored(settings?.taxId),
    vatId: stored(settings?.vatId),
    legalForm: stored(settings?.legalForm),
    tennisClubName: text(settings?.tennisClubName, name),
    paymentConfirmationTitle: stored(settings?.paymentConfirmationTitle),
    paymentConfirmationTaxNotice: stored(
      settings?.paymentConfirmationTaxNotice,
    ),
    paymentConfirmationLegalNotes: stored(
      settings?.paymentConfirmationLegalNotes,
    ),
    paymentConfirmationTitleScope: {
      appliesToAll: settings?.paymentConfirmationTitleAppliesToAll ?? true,
      courseIds: [...(settings?.paymentConfirmationTitleCourseIds ?? [])],
      planIds: [...(settings?.paymentConfirmationTitlePlanIds ?? [])],
    },
    paymentConfirmationTaxNoticeScope: {
      appliesToAll: settings?.paymentConfirmationTaxNoticeAppliesToAll ?? true,
      courseIds: [...(settings?.paymentConfirmationTaxNoticeCourseIds ?? [])],
      planIds: [...(settings?.paymentConfirmationTaxNoticePlanIds ?? [])],
    },
    paymentConfirmationLegalNotesScope: {
      appliesToAll:
        settings?.paymentConfirmationLegalNotesAppliesToAll ?? true,
      courseIds: [...(settings?.paymentConfirmationLegalNotesCourseIds ?? [])],
      planIds: [...(settings?.paymentConfirmationLegalNotesPlanIds ?? [])],
    },
    colorPrimary: isHexColorValue(settings?.colorPrimary, ASC_LAJEN.red),
    colorCardStart: isHexColorValue(settings?.colorCardStart, ASC_LAJEN.red),
    colorCardMid: isHexColorValue(settings?.colorCardMid, ASC_LAJEN.navy),
    colorCardEnd: isHexColorValue(settings?.colorCardEnd, ASC_LAJEN.green),
    logoUrl: clubLogoUrl(settings),
    stampUrl: clubStampUrl(settings),
  };
}

export function paymentConfirmationTitle(brand: ClubBrand) {
  return paymentConfirmationTitleFor(brand);
}

export function paymentConfirmationLegalNotes(brand: ClubBrand) {
  return paymentConfirmationLegalNotesFor(brand);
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

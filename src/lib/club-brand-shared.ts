/** Client-sichere Brand-Typen und Konstanten (kein Prisma/Tenant). */

export type PaymentConfirmationScope = {
  appliesToAll: boolean;
  courseIds: string[];
  planIds: string[];
};

export type ClubBrand = {
  name: string;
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
  /** Leer = Standardüberschrift „Einzahlungsbestätigung“. */
  paymentConfirmationTitle: string;
  /** Optionaler Steuerhinweis auf der Einzahlungsbestätigung. */
  paymentConfirmationTaxNotice: string;
  /**
   * Fußnoten der Einzahlungsbestätigung (eine je Zeile).
   * Leer = Standard-MwSt./Stempelsteuer-Hinweise.
   */
  paymentConfirmationLegalNotes: string;
  paymentConfirmationTitleScope: PaymentConfirmationScope;
  paymentConfirmationTaxNoticeScope: PaymentConfirmationScope;
  paymentConfirmationLegalNotesScope: PaymentConfirmationScope;
  colorPrimary: string;
  colorCardStart: string;
  colorCardMid: string;
  colorCardEnd: string;
  logoUrl: string | null;
  stampUrl: string | null;
};

/** Standard-Fußnoten, wenn der Verein keine eigenen hinterlegt. */
export const DEFAULT_PAYMENT_CONFIRMATION_LEGAL_NOTES = [
  "Nicht Mehrwertsteuerpflichtig im Sinne des Artikel 4, DPR. Nr. 633/1972.",
  "Nicht Stempelsteuerpflichtig gemäß Tabelle im Anhang des DPR 642/1972, Art 7 letzter A",
] as const;

export const DEFAULT_PAYMENT_CONFIRMATION_TITLE = "Einzahlungsbestätigung";

export const DEFAULT_PAYMENT_CONFIRMATION_SCOPE: PaymentConfirmationScope = {
  appliesToAll: true,
  courseIds: [],
  planIds: [],
};

export function paymentConfirmationScopeApplies(
  scope: PaymentConfirmationScope,
  target: { courseId?: string | null; planId?: string | null },
) {
  if (scope.appliesToAll) return true;
  if (target.courseId && scope.courseIds.includes(target.courseId)) return true;
  if (target.planId && scope.planIds.includes(target.planId)) return true;
  return false;
}

export function paymentConfirmationTitleFor(brand: ClubBrand) {
  return brand.paymentConfirmationTitle || DEFAULT_PAYMENT_CONFIRMATION_TITLE;
}

export function paymentConfirmationLegalNotesFor(brand: ClubBrand) {
  const lines = brand.paymentConfirmationLegalNotes
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  return lines.length > 0
    ? lines
    : [...DEFAULT_PAYMENT_CONFIRMATION_LEGAL_NOTES];
}

/** Überschrift, Steuerhinweis und Fußnoten je eigener Kurs-/Abo-Geltung. */
export function paymentConfirmationCopyFor(
  brand: ClubBrand,
  target: { courseId?: string | null; planId?: string | null },
) {
  return {
    title: paymentConfirmationScopeApplies(
      brand.paymentConfirmationTitleScope,
      target,
    )
      ? paymentConfirmationTitleFor(brand)
      : DEFAULT_PAYMENT_CONFIRMATION_TITLE,
    taxNotice: paymentConfirmationScopeApplies(
      brand.paymentConfirmationTaxNoticeScope,
      target,
    )
      ? brand.paymentConfirmationTaxNotice.trim()
      : "",
    legalNotes: paymentConfirmationScopeApplies(
      brand.paymentConfirmationLegalNotesScope,
      target,
    )
      ? paymentConfirmationLegalNotesFor(brand)
      : ([] as string[]),
  };
}

const HEX = /^#[0-9a-fA-F]{6}$/;

export function isHexColor(value: string) {
  return HEX.test(value.trim());
}

export function isHexColorValue(
  value: string | null | undefined,
  fallback: string,
) {
  const raw = value?.trim() ?? "";
  return HEX.test(raw) ? raw.toLowerCase() : fallback;
}

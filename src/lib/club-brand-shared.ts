/** Client-sichere Brand-Typen und Konstanten (kein Prisma/Tenant). */

export type ClubBrand = {
  /** false, wenn kein Verein im Kontext ist. */
  legacy: boolean;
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

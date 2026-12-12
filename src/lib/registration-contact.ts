import { ageFromBirthDate } from "@/lib/pricing";

/**
 * Telefon für Anmeldungs-Listen: bei Minderjährigen (< 18) die Nummer
 * der buchenden Person, sonst die eigene.
 */
export function registrationContactPhone(input: {
  birthDate: Date;
  phone: string | null | undefined;
  purchasedByPhone?: string | null | undefined;
}): string | null {
  const age = ageFromBirthDate(input.birthDate);
  if (age < 18) {
    const bookerPhone = input.purchasedByPhone?.trim();
    if (bookerPhone) return bookerPhone;
  }
  const own = input.phone?.trim();
  return own || null;
}

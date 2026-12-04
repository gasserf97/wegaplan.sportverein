import { z } from "zod";

export const GENDERS = ["FEMALE", "MALE", "DIVERSE"] as const;

export type Gender = (typeof GENDERS)[number];

export const genderField = z.enum(GENDERS, {
  error: "Bitte das Geschlecht auswählen.",
});

const GENDER_LABELS: Record<Gender, string> = {
  FEMALE: "Weiblich",
  MALE: "Männlich",
  DIVERSE: "Divers",
};

export function genderLabel(gender: Gender | null | undefined) {
  if (!gender) return "";
  return GENDER_LABELS[gender];
}

function normalizeGenderText(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss");
}

const GENDER_ALIASES: Record<string, Gender> = {
  female: "FEMALE",
  weiblich: "FEMALE",
  frau: "FEMALE",
  w: "FEMALE",
  f: "FEMALE",
  femmina: "FEMALE",
  donna: "FEMALE",
  male: "MALE",
  maennlich: "MALE",
  mann: "MALE",
  herr: "MALE",
  m: "MALE",
  maschio: "MALE",
  uomo: "MALE",
  diverse: "DIVERSE",
  divers: "DIVERSE",
  d: "DIVERSE",
  altro: "DIVERSE",
};

export function parseGender(value: string | null | undefined): Gender | null {
  const key = normalizeGenderText(value ?? "");
  if (!key) return null;
  return GENDER_ALIASES[key] ?? null;
}

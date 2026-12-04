import { parseBirthDate } from "@/lib/format";
import { parseGender, type Gender } from "@/lib/gender";
import {
  isFamilyEmailPlaceholder,
  joinPersonName,
  parseTaxId,
  splitPersonName,
} from "@/lib/profile";
import { buildXlsx, type XlsxCell } from "@/lib/xlsx-workbook";
import { normalizeUsername } from "@/lib/username";

export const MEMBER_IMPORT_HEADERS = [
  "Familiennummer",
  "Kontoinhaber",
  "Vorname",
  "Nachname",
  "E-Mail",
  "Telefon",
  "Steuernummer",
  "Straße",
  "PLZ",
  "Ort",
  "Geburtsdatum",
  "Geschlecht",
  "Login möglich",
] as const;

export type MemberImportNotice = {
  row: number;
  message: string;
};

export type MemberImportResult = {
  created: number;
  updated: number;
  linked: number;
  notices: MemberImportNotice[];
};

export type ExistingUser = {
  id: string;
  email: string;
  taxId: string;
  username: string;
  name: string;
  managedById: string | null;
  dependentCount: number;
};

export type PreparedRow = {
  row: number;
  familyKey: string;
  accountHolder: boolean | null;
  familyOf: string;
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  taxId: string;
  street: string;
  postalCode: string;
  city: string;
  birthDate: Date | null;
  gender: Gender | null;
  canLogin: boolean | null;
};

function headerKey(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/\s+/g, " ");
}

function cell(row: string[], index: number) {
  return (row[index] ?? "").trim();
}

function parseYesNo(value: string): boolean | null {
  const text = headerKey(value);
  if (!text) return null;
  if (["ja", "j", "yes", "y", "1", "wahr", "true"].includes(text)) return true;
  if (["nein", "n", "no", "0", "falsch", "false"].includes(text)) return false;
  return null;
}

function excelSerialToDate(serial: number) {
  const utc = Date.UTC(1899, 11, 30) + Math.round(serial) * 86_400_000;
  const date = new Date(utc);
  const iso = date.toISOString().slice(0, 10);
  return parseBirthDate(iso);
}

function parseImportBirthDate(value: string) {
  if (!value) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (iso) return parseBirthDate(`${iso[1]}-${iso[2]}-${iso[3]}`);
  const german = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(value);
  if (german) {
    const day = german[1]!.padStart(2, "0");
    const month = german[2]!.padStart(2, "0");
    return parseBirthDate(`${german[3]}-${month}-${day}`);
  }
  if (/^\d+(\.\d+)?$/.test(value)) return excelSerialToDate(Number(value));
  return null;
}

function blankRow(values: string[]) {
  return values.every((value) => value.trim() === "");
}

export function prepareRows(grid: string[][]) {
  const headers = (grid[0] ?? []).map(headerKey);
  const indexOf = new Map<string, number>();
  headers.forEach((header, index) => {
    if (header && !indexOf.has(header)) indexOf.set(header, index);
  });
  if (!indexOf.has("vorname") && !indexOf.has("name") && !indexOf.has("e-mail") && !indexOf.has("email")) {
    throw new Error(
      "Die erste Zeile braucht die Spalten der Vorlage, zum Beispiel Vorname, Nachname und E-Mail.",
    );
  }

  const rows: PreparedRow[] = [];
  const notices: MemberImportNotice[] = [];
  for (let i = 1; i < grid.length; i++) {
    const line = grid[i] ?? [];
    if (blankRow(line)) continue;
    const read = (header: string) => {
      const index = indexOf.get(header);
      return index == null ? "" : cell(line, index);
    };
    const name = read("name");
    const parts = splitPersonName(name);
    const birthRaw = read("geburtsdatum");
    const birthDate = birthRaw ? parseImportBirthDate(birthRaw) : null;
    if (birthRaw && !birthDate) {
      notices.push({
        row: i + 1,
        message: `Geburtsdatum „${birthRaw}“ ist ungültig.`,
      });
      continue;
    }
    const taxRaw = read("steuernummer");
    const taxId = taxRaw ? parseTaxId(taxRaw) : "";
    if (taxRaw && !taxId) {
      notices.push({
        row: i + 1,
        message: "Steuernummer ist nicht gültig.",
      });
      continue;
    }
    const email = read("e-mail") || read("email");
    const holderRaw = read("kontoinhaber");
    const loginRaw = read("login moeglich");
    const holder = parseYesNo(holderRaw);
    const canLogin = parseYesNo(loginRaw);
    if (holderRaw && holder == null) {
      notices.push({ row: i + 1, message: "Kontoinhaber bitte mit Ja oder Nein füllen." });
      continue;
    }
    if (loginRaw && canLogin == null) {
      notices.push({ row: i + 1, message: "Login möglich bitte mit Ja oder Nein füllen." });
      continue;
    }
    const hasGenderColumn = indexOf.has("geschlecht");
    const genderRaw = read("geschlecht");
    const gender = hasGenderColumn || genderRaw ? parseGender(genderRaw) : null;
    if ((hasGenderColumn || genderRaw) && !gender) {
      notices.push({
        row: i + 1,
        message: genderRaw
          ? `Geschlecht „${genderRaw}“ ist ungültig. Erlaubt sind weiblich, männlich und divers.`
          : "Bitte das Geschlecht angeben (weiblich, männlich oder divers).",
      });
      continue;
    }
    rows.push({
      row: i + 1,
      familyKey: read("familiennummer"),
      accountHolder: holder,
      familyOf: read("familienkonto von"),
      username: read("benutzername"),
      firstName: read("vorname") || parts.firstName,
      lastName: read("nachname") || parts.lastName,
      email: email.toLowerCase(),
      phone: read("telefon") || read("mobiltelefon"),
      taxId: taxId ?? "",
      street: read("strasse"),
      postalCode: read("plz"),
      city: read("ort"),
      birthDate,
      gender,
      canLogin,
    });
  }
  return { rows, notices };
}

function personLabel(row: PreparedRow) {
  return joinPersonName(row.firstName, row.lastName) || row.email || `Zeile ${row.row}`;
}

export function chooseHolders(group: PreparedRow[], notices: MemberImportNotice[]) {
  const marked = group.filter((row) => row.accountHolder === true);
  if (group.some((row) => row.accountHolder != null)) {
    if (marked.length !== 1) {
      for (const row of group) {
        notices.push({
          row: row.row,
          message: "Jede Familiennummer braucht genau einen Kontoinhaber (Ja).",
        });
      }
      return null;
    }
    return marked[0]!;
  }
  const adults = group.filter((row) => row.canLogin !== false);
  const holder = adults[0] ?? null;
  if (!holder) {
    for (const row of group) {
      notices.push({
        row: row.row,
        message: "Familiennummer ohne Kontoinhaber mit Login.",
      });
    }
    return null;
  }
  if (adults.length > 1) {
    notices.push({
      row: holder.row,
      message: `${personLabel(holder)} wird Kontoinhaber, weil niemand mit Ja markiert ist.`,
    });
  }
  return holder;
}

export function matchExisting(row: PreparedRow, users: ExistingUser[]) {
  const byTax = row.taxId
    ? users.find((user) => user.taxId.toUpperCase() === row.taxId.toUpperCase())
    : undefined;
  const byEmail =
    row.email && !isFamilyEmailPlaceholder(row.email)
      ? users.find((user) => user.email.toLowerCase() === row.email)
      : undefined;
  const byUsername = row.username
    ? users.find((user) => user.username === normalizeUsername(row.username))
    : undefined;
  const found = [byTax, byEmail, byUsername].filter(
    (user): user is ExistingUser => Boolean(user),
  );
  const ids = new Set(found.map((user) => user.id));
  if (ids.size > 1) return { error: "E-Mail, Steuernummer und Benutzername gehören zu verschiedenen Personen." };
  return { user: found[0] ?? null };
}

export function memberImportTemplateBuffer() {
  const rows: XlsxCell[][] = [
    ["1", "Ja", "Anna", "Berger", "anna.berger@example.com", "+393331110001", "BRGNNA80A41H501U", "Musterstraße 1", "39100", "Musterstadt", "1980-01-01", "Weiblich", "Ja"],
    ["1", "Nein", "Mia", "Berger", "", "", "BRGMIA15A41H501U", "", "", "", "2015-01-01", "Weiblich", "Nein"],
  ];
  return buildXlsx([
    {
      name: "Mitglieder",
      headers: [...MEMBER_IMPORT_HEADERS],
      rows,
    },
  ]);
}


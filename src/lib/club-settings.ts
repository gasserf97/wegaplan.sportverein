import { decryptSecret } from "@/lib/club-secrets";
import { prisma } from "@/lib/prisma";
import { currentClubId } from "@/lib/tenant";

export type ClubWithSettings = NonNullable<
  Awaited<ReturnType<typeof loadClubRecord>>
>;

async function loadClubRecord(clubId: string) {
  return prisma.club.findUnique({
    where: { id: clubId },
    include: { settings: true },
  });
}

export async function getCurrentClubRecord() {
  const clubId = await currentClubId();
  if (!clubId) return null;
  return loadClubRecord(clubId);
}

export type MailEnvOverlay = {
  MAIL_PROVIDER: string;
  MAIL_FROM: string;
  BREVO_API_KEY: string;
  RESEND_API_KEY: string;
  SMTP_HOST: string;
  SMTP_PORT: string;
  SMTP_USER: string;
  SMTP_PASS: string;
};

function clubMailConfigured(settings: {
  mailProvider: string;
  brevoApiKey: string;
  resendApiKey: string;
  smtpHost: string;
  smtpUser?: string;
  smtpPass?: string;
} | null) {
  if (!settings) return false;
  const provider = settings.mailProvider.trim().toLowerCase();
  if (!provider) return false;
  if (provider === "brevo") return Boolean(decryptSecret(settings.brevoApiKey));
  if (provider === "resend") return Boolean(decryptSecret(settings.resendApiKey));
  if (provider === "smtp") {
    // Ohne Passwort/Benutzer gilt die Vereins-SMTP nicht als fertig.
    // Sonst verdeckt sie den zentralen Versand und meldet „SMTP_PASS fehlt“.
    return Boolean(
      settings.smtpHost.trim() &&
        (settings.smtpUser ?? "").trim() &&
        decryptSecret(settings.smtpPass ?? ""),
    );
  }
  return false;
}

/**
 * Absender ohne @ (nur Vereinsname) plus Backup-Empfänger wird zu
 * „Name <empfaenger@verein.de>“. Sonst bliebe MAIL_FROM ungültig und der
 * Backup-Cron bricht ab.
 */
export function clubMailFromAddress(mailFrom: string, backupEmail: string) {
  const from = mailFrom.trim();
  if (from.includes("@")) return from;
  const backup =
    backupEmail
      .split(/[,;]+/)
      .map((item) => item.trim())
      .find((item) => item.includes("@")) ?? "";
  if (!backup) return from;
  if (from) return `${from} <${backup}>`;
  return backup;
}

const PLATFORM_SETTINGS_ID = "default";

export async function getPlatformSettings() {
  return prisma.platformSettings.upsert({
    where: { id: PLATFORM_SETTINGS_ID },
    create: { id: PLATFORM_SETTINGS_ID },
    update: {},
  });
}

export function clubExportStem(name: string) {
  const stem = name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return stem || "Verein";
}

function cleanApiKey(value: string) {
  return value.replace(/\s+/g, "");
}

function overlayFromMailSettings(settings: {
  mailProvider: string;
  mailFrom: string;
  brevoApiKey: string;
  resendApiKey: string;
  smtpHost: string;
  smtpPort: string;
  smtpUser: string;
  smtpPass: string;
}): MailEnvOverlay | null {
  if (!clubMailConfigured(settings)) return null;
  const mailFrom = settings.mailFrom.trim();
  const resolved =
    mailFrom.includes("@")
      ? mailFrom
      : settings.smtpUser.includes("@")
        ? mailFrom
          ? `${mailFrom} <${settings.smtpUser.trim()}>`
          : settings.smtpUser.trim()
        : mailFrom;
  if (!resolved.includes("@")) return null;
  return {
    MAIL_PROVIDER: settings.mailProvider ?? "",
    MAIL_FROM: resolved,
    BREVO_API_KEY: cleanApiKey(decryptSecret(settings.brevoApiKey ?? "")),
    RESEND_API_KEY: cleanApiKey(decryptSecret(settings.resendApiKey ?? "")),
    SMTP_HOST: settings.smtpHost ?? "",
    SMTP_PORT: settings.smtpPort ?? "",
    SMTP_USER: settings.smtpUser ?? "",
    SMTP_PASS: decryptSecret(settings.smtpPass ?? ""),
  };
}

/** Anzeigename im Absender. Gesetzter Absender-Name geht vor Briefname und Vereinsname. */
export function senderDisplayName(input: {
  mailSenderName?: string | null;
  letterName?: string | null;
  clubName?: string | null;
}) {
  return (
    input.mailSenderName?.trim() ||
    input.letterName?.trim() ||
    input.clubName?.trim() ||
    ""
  );
}

export function hasExplicitSenderName(mailSenderName?: string | null) {
  return Boolean(mailSenderName?.trim());
}

/** Anzeigename im Absender. Ohne Verein leer. */
export async function clubSenderDisplayName() {
  return (await clubSenderHeading()).name;
}

/** true, wenn der Verein einen eigenen Absender-Namen gesetzt hat. */
export async function clubSenderNameIsExplicit() {
  return (await clubSenderHeading()).explicit;
}

export async function clubSenderHeading() {
  const club = await getCurrentClubRecord();
  if (!club) return { name: "", explicit: false };
  return {
    name: senderDisplayName({
      mailSenderName: club.settings?.mailSenderName,
      letterName: club.settings?.letterName,
      clubName: club.name,
    }),
    explicit: hasExplicitSenderName(club.settings?.mailSenderName),
  };
}

/**
 * Nur zentraler Versand. Der Anzeigename kommt in `mail.ts` vom aktuellen Verein.
 */
export async function mailEnvOverlay(): Promise<MailEnvOverlay | null> {
  return platformMailOverlay();
}

/** Nur die zentrale Plattform-Mail, ohne die Einstellungen des aktuellen Vereins. */
export async function platformMailOverlay(): Promise<MailEnvOverlay | null> {
  const platform = await getPlatformSettings();
  return overlayFromMailSettings(platform);
}

export async function registrationBackupEmailSetting() {
  const club = await getCurrentClubRecord();
  if (!club) return null;
  return club.settings?.registrationBackupEmail?.trim() ?? "";
}

export async function supportNotifyEmailSetting() {
  const club = await getCurrentClubRecord();
  if (!club) return process.env.SUPPORT_TICKET_NOTIFY_EMAIL?.trim() || "";
  return club.settings?.supportTicketNotifyEmail?.trim() ?? "";
}

export async function stripeFeeSetting(): Promise<{
  percent: string | null;
  fixedCents: string | null;
}> {
  const club = await getCurrentClubRecord();
  if (!club) {
    return { percent: null, fixedCents: null };
  }
  return {
    percent: club.settings?.stripeFeePercent?.trim() || null,
    fixedCents: club.settings?.stripeFeeFixedCents?.trim() || null,
  };
}

export async function clubShowcaseMode(): Promise<boolean | null> {
  const club = await getCurrentClubRecord();
  if (!club) return null;
  return club.settings?.showcaseMode ?? null;
}

export async function clubImpressumUrl() {
  const club = await getCurrentClubRecord();
  if (!club) return "";
  return club.settings?.impressumUrl?.trim() ?? "";
}

export async function clubDisplayName() {
  const club = await getCurrentClubRecord();
  return club?.name?.trim() || "Sportverein";
}

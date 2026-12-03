import { AsyncLocalStorage } from "node:async_hooks";
import { PASSWORD_RESET_HOURS } from "@/lib/password-reset-config";

export type MailDeliveryResult =
  | { sent: true; messageId?: string; provider: MailProvider }
  | { sent: false; message: string };

export type MailProvider = "brevo" | "resend" | "smtp";

export type MailStatus = {
  configured: boolean;
  provider: MailProvider | null;
  fromAddress: string | null;
  issue: string | null;
  warnings: string[];
};

const BLOCKED_RECIPIENT_HOSTS = new Set([
  "example.com",
  "example.org",
  "example.net",
  "test",
  "localhost",
  "invalid",
]);

const SMTP_TIMEOUT_MS = 12_000;

type MailOverlay = Record<string, string> | null;
const mailAls = new AsyncLocalStorage<MailOverlay>();

async function mailContext<T>(
  fn: () => Promise<T> | T,
  source: "auto" | "platform" = "auto",
): Promise<T> {
  if (source === "auto" && mailAls.getStore() !== undefined) return await fn();
  const { mailEnvOverlay, platformMailOverlay } = await import("@/lib/club-settings");
  const overlay =
    source === "platform" ? await platformMailOverlay() : await mailEnvOverlay();
  return mailAls.run(overlay, async () => fn());
}

async function clubMailName() {
  try {
    const { clubDisplayName } = await import("@/lib/club-settings");
    return await clubDisplayName();
  } catch {
    return "Sportverein";
  }
}

async function clubSenderName() {
  try {
    const { clubSenderHeading } = await import("@/lib/club-settings");
    return await clubSenderHeading();
  } catch {
    return { name: "", explicit: false };
  }
}

/**
 * „Verein <mail@domain>“. Ein gesetzter Absender-Name ersetzt einen Namen in
 * MAIL_FROM. Ohne eigenen Namen bleibt ein dort hinterlegter Name stehen.
 */
function withSenderDisplayName(
  rawFrom: string,
  displayName: string,
  force = false,
) {
  const parsed = parseFromAddress(rawFrom);
  if (!parsed) return rawFrom;
  if (!force && parsed.name?.trim()) return rawFrom;
  const name = displayName.trim().replace(/[\r\n<>"]/g, "");
  if (!name) return parsed.email;
  return `${name} <${parsed.email}>`;
}

function stripQuotes(value: string) {
  let next = value.trim();
  if (
    (next.startsWith('"') && next.endsWith('"')) ||
    (next.startsWith("'") && next.endsWith("'"))
  ) {
    next = next.slice(1, -1).trim();
  }
  return next;
}

/** Vereins-Einstellungen, sonst Prozess-Umgebung. */
function env(name: string) {
  const overlay = mailAls.getStore();
  if (overlay && Object.prototype.hasOwnProperty.call(overlay, name)) {
    return stripQuotes(overlay[name] ?? "");
  }
  return stripQuotes(process.env[name] ?? "");
}

function smtpPass() {
  return env("SMTP_PASS") || env("SMTP_PASSWORD");
}

function parseFromAddress(raw: string): { name?: string; email: string } | null {
  const angle = raw.match(/^(.*)<([^>]+)>$/);
  if (angle) {
    const email = angle[2].trim();
    const name = angle[1].trim().replace(/^"|"$/g, "");
    if (!email.includes("@")) return null;
    return name ? { name, email } : { email };
  }
  if (raw.includes("@")) return { email: raw.trim() };
  return null;
}

/** Rejects placeholder / demo addresses that providers refuse. */
export function isSendableEmail(email: string | null | undefined) {
  const value = email?.trim() ?? "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return false;
  if (/\.local$/i.test(value)) return false;
  const host = value.split("@")[1]?.toLowerCase() ?? "";
  if (BLOCKED_RECIPIENT_HOSTS.has(host)) return false;
  if (host.endsWith(".example") || host.endsWith(".test")) return false;
  return true;
}

function smtpHostSet() {
  return Boolean(env("SMTP_HOST"));
}

function smtpReady() {
  return Boolean(env("SMTP_HOST") && env("SMTP_USER") && smtpPass());
}

function brevoReady() {
  return Boolean(env("BREVO_API_KEY") && resolveFromRaw());
}

function resendReady() {
  return Boolean(env("RESEND_API_KEY") && resolveFromRaw());
}

function resolveFromRaw() {
  const configured = env("MAIL_FROM");
  if (configured) return configured;
  const smtpUser = env("SMTP_USER");
  if (smtpUser.includes("@")) return smtpUser;
  return "";
}

/**
 * Prefer HTTPS APIs (Brevo/Resend). SMTP often hangs on Render free tier
 * because outbound ports 25/465/587 are blocked.
 */
function mailProvider(): MailProvider | null {
  const forced = env("MAIL_PROVIDER").toLowerCase();
  if (forced === "brevo" || forced === "resend" || forced === "smtp") {
    return forced;
  }
  if (brevoReady()) return "brevo";
  if (resendReady()) return "resend";
  if (smtpHostSet() || smtpReady()) return "smtp";
  return null;
}

function isMailConfiguredSync() {
  const provider = mailProvider();
  if (provider === "brevo") return brevoReady();
  if (provider === "resend") return resendReady();
  if (provider === "smtp") return smtpReady();
  return false;
}

export async function isMailConfigured() {
  return mailContext(() => isMailConfiguredSync());
}

/** Human-readable hint when mail is not ready (shown in UI). */
function mailConfigIssueSync(): string | null {
  if (isMailConfiguredSync()) return null;

  if (env("MAIL_PROVIDER").toLowerCase() === "smtp" || smtpHostSet()) {
    const missingSmtp = [
      !env("SMTP_HOST") ? "SMTP-Host" : null,
      !env("SMTP_USER") ? "SMTP-Benutzer" : null,
      !smtpPass() ? "SMTP-Passwort" : null,
    ].filter(Boolean) as string[];
    if (missingSmtp.length > 0) {
      return `SMTP unvollständig – es fehlt noch: ${missingSmtp.join(", ")}. Unter Vereine → Zentraler E-Mail-Versand speichern.`;
    }
  }

  if (!resolveFromRaw()) {
    return "Absender-Adresse fehlt unter Vereine → Zentraler E-Mail-Versand.";
  }

  return "E-Mail nicht konfiguriert. Unter Vereine → Zentraler E-Mail-Versand SMTP hinterlegen.";
}

export async function mailConfigIssue() {
  return mailContext(() => mailConfigIssueSync());
}

function mailFromEmail(): string | null {
  const parsed = parseFromAddress(resolveFromRaw());
  return parsed?.email.toLowerCase() ?? null;
}

function collectMailWarnings(provider: MailProvider | null): string[] {
  const warnings: string[] = [];
  const from = mailFromEmail();
  if (!provider || !from) return warnings;

  if (provider === "resend") {
    if (from.endsWith("@gmail.com") || from.endsWith("@googlemail.com")) {
      warnings.push(
        "Resend erlaubt keinen @gmail.com-Absender. Brevo nutzen (BREVO_API_KEY + MAIL_FROM) oder eine bei Resend verifizierte Domain.",
      );
    }
    if (from === "onboarding@resend.dev") {
      warnings.push(
        "Test-Absender onboarding@resend.dev: Resend liefert nur an die E-Mail des Resend-Kontos – nicht an Mitglieder.",
      );
    }
  }

  if (provider === "smtp") {
    warnings.push(
      "SMTP-Ports 587/465 sind auf diesem Hosting oft blockiert. Wenn der Versand hängt, braucht der Server einen Plan mit freiem SMTP oder einen HTTPS-Versanddienst.",
    );
  }

  return warnings;
}

/** Status for admin UI – no secrets. */
export async function getMailStatus(): Promise<MailStatus> {
  return mailContext(() => {
  const provider = mailProvider();
  const configured = isMailConfiguredSync();
  const fromAddress = mailFromEmail();
  const issue = configured ? null : mailConfigIssueSync();
  const warnings = collectMailWarnings(provider);
  return { configured, provider, fromAddress, issue, warnings };
  });
}

function validateFromForProvider(
  provider: MailProvider,
  from: string,
): MailDeliveryResult | null {
  const parsed = parseFromAddress(from);
  if (!parsed) {
    return {
      sent: false,
      message:
        "MAIL_FROM fehlt oder ist ungültig (z. B. Verein <mail@example.com>).",
    };
  }
  const email = parsed.email.toLowerCase();
  if (
    provider === "resend" &&
    (email.endsWith("@gmail.com") || email.endsWith("@googlemail.com"))
  ) {
    return {
      sent: false,
      message:
        "Resend erlaubt keinen @gmail.com-Absender. In Render BREVO_API_KEY + MAIL_PROVIDER=brevo setzen oder eine verifizierte Domain bei Resend nutzen.",
    };
  }
  return null;
}

function getMailFrom(): MailDeliveryResult | { from: string } {
  const raw = resolveFromRaw();
  if (!raw || !parseFromAddress(raw)) {
    return {
      sent: false,
      message:
        "MAIL_FROM fehlt oder ist ungültig (z. B. Verein <mail@example.com>).",
    };
  }
  return { from: raw };
}

async function parseJsonError(response: Response, fallbackPrefix: string) {
  const fallback = `${fallbackPrefix} HTTP ${response.status}`;
  const text = await response.text();
  try {
    const data = JSON.parse(text) as {
      message?: string;
      error?: string | { message?: string };
    };
    if (typeof data.message === "string") return data.message;
    if (typeof data.error === "string") return data.error;
    if (data.error && typeof data.error === "object" && data.error.message) {
      return data.error.message;
    }
    return text.slice(0, 300) || fallback;
  } catch {
    return text.slice(0, 300) || fallback;
  }
}

function friendlyProviderMessage(detail: string) {
  if (/key not found/i.test(detail)) {
    return "Der hinterlegte Brevo-API-Key ist ungültig. Brevo wird nicht mehr verwendet – unter Vereine → Zentraler E-Mail-Versand SMTP speichern.";
  }
  if (/535|authentication unsuccessful|invalid login/i.test(detail)) {
    if (/outlook\.com|office365/i.test(detail)) {
      return "Microsoft 365 hat die SMTP-Anmeldung abgelehnt. Für Titan/GoDaddy-Mail nicht smtp.office365.com nutzen, sondern smtpout.secureserver.net Port 465.";
    }
    return "SMTP-Anmeldung abgelehnt. Bei Titan/GoDaddy: Host smtpout.secureserver.net, Port 465, Benutzer und Absender = volle Postfach-Adresse, Passwort = Postfach-Passwort (nicht das GoDaddy-Konto). In Titan unter Einstellungen „Titan in anderen Apps“ aktivieren.";
  }
  if (/ETIMEDOUT|timeout|ESOCKET|ENETUNREACH|ECONNREFUSED/i.test(detail)) {
    return "SMTP-Verbindung hängt/timeout – der Server blockiert die Ports 587/465. Zentraler Versand per SMTP funktioniert auf diesem Hosting oft nicht.";
  }
  if (/not verified|gmail\.com domain/i.test(detail)) {
    return "Absender-Domain nicht verifiziert. Bei Brevo oder Resend die Domain des Absenders freischalten.";
  }
  if (/example\.com|testing email/i.test(detail)) {
    return "Demo-Adressen (@example.com) werden abgelehnt. Bitte eine echte Empfänger-E-Mail im Profil hinterlegen.";
  }
  return detail;
}

export type MailAttachment = {
  filename: string;
  content: Buffer;
  contentType?: string;
  /** Inline-Bild in HTML (`cid:…`). */
  cid?: string;
};

type OutgoingMail = {
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
  attachments?: MailAttachment[];
};

function brevoAttachmentPayload(attachments?: MailAttachment[]) {
  if (!attachments?.length) return undefined;
  return attachments.map((item) => ({
    name: item.filename,
    content: item.content.toString("base64"),
    ...(item.cid ? { contentId: item.cid } : {}),
  }));
}

function resendAttachmentPayload(attachments?: MailAttachment[]) {
  if (!attachments?.length) return undefined;
  return attachments.map((item) => ({
    filename: item.filename,
    content: item.content.toString("base64"),
    content_type: item.contentType ?? "application/pdf",
    ...(item.cid ? { content_id: item.cid } : {}),
  }));
}

async function sendViaBrevo(options: OutgoingMail): Promise<MailDeliveryResult> {
  const apiKey = env("BREVO_API_KEY");
  const sender = parseFromAddress(options.from);
  if (!apiKey || !sender) {
    return { sent: false, message: mailConfigIssueSync() ?? "Brevo unvollständig." };
  }

  const attachment = brevoAttachmentPayload(options.attachments);
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender: sender.name
        ? { name: sender.name, email: sender.email }
        : { email: sender.email },
      replyTo: { email: sender.email, name: sender.name ?? sender.email },
      to: [
        {
          email: options.to,
          // Öffnungsbild sendibt3.com/tr/op/ abschalten. Brevo wertet das
          // nur im Enterprise-Tarif aus, sonst bleibt das Bild drin.
          removeTrackingPixel: true,
          contactPixelTrackingConsent: false,
        },
      ],
      subject: options.subject,
      htmlContent: options.html,
      textContent: options.text,
      // Klick- und Öffnungs-Tracking hängt sendibt3.com an die Mail.
      headers: {
        "X-Mailin-Track": "0",
        "X-Mailin-Track-Clicks": "0",
        "X-Mailin-Track-Opens": "0",
      },
      ...(attachment ? { attachment } : {}),
    }),
  });

  if (!response.ok) {
    const detail = friendlyProviderMessage(
      await parseJsonError(response, "Brevo"),
    );
    console.error("Brevo", response.status, detail);
    return {
      sent: false,
      message: `E-Mail-Versand fehlgeschlagen: ${detail}`,
    };
  }
  let messageId: string | undefined;
  try {
    const data = (await response.json()) as { messageId?: string };
    messageId = data.messageId;
  } catch {
    // body optional
  }
  console.info("Brevo gesendet", options.to, messageId ?? "ok");
  return { sent: true, messageId, provider: "brevo" };
}

async function sendViaSmtp(options: OutgoingMail): Promise<MailDeliveryResult> {
  if (!smtpReady()) {
    return {
      sent: false,
      message: mailConfigIssueSync() ?? "SMTP unvollständig konfiguriert.",
    };
  }

  try {
    const nodemailer = await import("nodemailer");
    const createTransport =
      nodemailer.createTransport ?? nodemailer.default.createTransport;
    const port = Number(env("SMTP_PORT") || "587");
    const transporter = createTransport({
      host: env("SMTP_HOST"),
      port,
      secure: port === 465,
      connectionTimeout: SMTP_TIMEOUT_MS,
      greetingTimeout: SMTP_TIMEOUT_MS,
      socketTimeout: SMTP_TIMEOUT_MS,
      auth: {
        user: env("SMTP_USER"),
        pass: smtpPass(),
      },
    });

    const sendPromise = transporter.sendMail({
      from: options.from,
      replyTo: options.from,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
      attachments: options.attachments?.map((item) => ({
        filename: item.filename,
        content: item.content,
        contentType: item.contentType ?? "application/pdf",
        ...(item.cid
          ? { cid: item.cid, contentDisposition: "inline" as const }
          : {}),
      })),
    });

    await Promise.race([
      sendPromise,
      new Promise((_, reject) => {
        setTimeout(() => {
          reject(
            new Error(
              `SMTP timeout after ${SMTP_TIMEOUT_MS}ms (Render blockiert oft Port ${port})`,
            ),
          );
        }, SMTP_TIMEOUT_MS + 1000);
      }),
    ]);

    console.info("SMTP gesendet", options.to);
    return { sent: true, provider: "smtp" };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "SMTP-Versand fehlgeschlagen.";
    console.error("SMTP", message);
    return {
      sent: false,
      message: `E-Mail-Versand fehlgeschlagen: ${friendlyProviderMessage(message)}`,
    };
  }
}

async function sendViaResend(options: OutgoingMail): Promise<MailDeliveryResult> {
  const apiKey = env("RESEND_API_KEY");
  if (!apiKey) {
    return { sent: false, message: "RESEND_API_KEY fehlt." };
  }

  const attachments = resendAttachmentPayload(options.attachments);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: options.from,
      reply_to: parseFromAddress(options.from)?.email,
      to: [options.to],
      subject: options.subject,
      html: options.html,
      text: options.text,
      ...(attachments ? { attachments } : {}),
    }),
  });
  if (!response.ok) {
    const detail = friendlyProviderMessage(
      await parseJsonError(response, "Resend"),
    );
    console.error("Resend", response.status, detail);
    return {
      sent: false,
      message: `E-Mail-Versand fehlgeschlagen: ${detail}`,
    };
  }
  let messageId: string | undefined;
  try {
    const data = (await response.json()) as { id?: string };
    messageId = data.id;
  } catch {
    // body optional
  }
  console.info("Resend gesendet", options.to, messageId ?? "ok");
  return { sent: true, messageId, provider: "resend" };
}

export async function sendMail(
  options: {
    to: string;
    subject: string;
    text: string;
    html: string;
    attachments?: MailAttachment[];
  },
  delivery?: { platformOnly?: boolean },
): Promise<MailDeliveryResult> {
  return mailContext(
    () => deliverMail(options),
    delivery?.platformOnly ? "platform" : "auto",
  );
}

async function deliverMail(options: {
  to: string;
  subject: string;
  text: string;
  html: string;
  attachments?: MailAttachment[];
}): Promise<MailDeliveryResult> {
  if (!isSendableEmail(options.to)) {
    return {
      sent: false,
      message:
        "Ungültige oder Demo-Empfängeradresse (z. B. @example.com). Bitte eine echte E-Mail im Profil hinterlegen.",
    };
  }

  const provider = mailProvider();
  if (!provider || !isMailConfiguredSync()) {
    return {
      sent: false,
      message:
        mailConfigIssueSync() ??
        "E-Mail-Versand ist nicht konfiguriert.",
    };
  }

  const fromResult = getMailFrom();
  if ("sent" in fromResult) return fromResult;

  const sender = await clubSenderName();
  const from = withSenderDisplayName(fromResult.from, sender.name, sender.explicit);
  const fromValidation = validateFromForProvider(provider, from);
  if (fromValidation) return fromValidation;

  if (provider === "brevo") {
    return sendViaBrevo({ from, ...options });
  }
  if (provider === "resend") {
    return sendViaResend({ from, ...options });
  }
  return sendViaSmtp({ from, ...options });
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");
}

async function clubMailSignature() {
  const {
    clubBrandEmailSignatureHtml,
    clubBrandEmailSignatureText,
    getClubBrand,
  } = await import("@/lib/club-brand");
  const brand = await getClubBrand();
  return {
    brand,
    text: clubBrandEmailSignatureText(brand),
    html: clubBrandEmailSignatureHtml(brand),
  };
}

export async function sendVerificationEmail(to: string, confirmUrl: string) {
  const club = await clubMailName();
  const signature = await clubMailSignature();
  const safeClub = escapeHtml(club);
  const subject = `Bitte bestätigen Sie Ihre E-Mail – ${club}`;
  const text = `Guten Tag,\n\nbitte bestätigen Sie Ihre E-Mail-Adresse für ${club} und legen Sie danach Ihr Passwort fest. Kopieren Sie diese Adresse in den Browser:\n${confirmUrl}\n\nDer Link gilt 48 Stunden.\n\n${signature.text}`;
  const href = escapeHtml(confirmUrl);
  // Kein <a href>: Brevo ersetzt den Link sonst durch sendibt3.com, die Mail landet im Spam.
  const html = `<p>Guten Tag,</p><p>bitte bestätigen Sie Ihre E-Mail-Adresse für ${safeClub} und legen Sie danach Ihr Passwort fest. Kopieren Sie diese Adresse in den Browser:</p><p>${href}</p><p>Der Link gilt 48 Stunden.</p>${signature.html}`;
  return sendMail({ to, subject, text, html });
}

export async function sendAccountInviteEmail(
  to: string,
  name: string,
  confirmUrl: string,
) {
  const club = await clubMailName();
  const signature = await clubMailSignature();
  const subject = `Ihr Familienkonto bei ${club}`;
  const safeName = name.trim() || "Mitglied";
  const text = `Guten Tag ${safeName},\n\nfür Sie wurde ein Zugang zum Familienkonto bei ${club} angelegt.\nBitte kopieren Sie diese Adresse in den Browser und legen Sie Ihr Passwort fest:\n${confirmUrl}\n\nDer Link gilt 48 Stunden.\n\n${signature.text}`;
  const href = escapeHtml(confirmUrl);
  const html = `<p>Guten Tag ${escapeHtml(safeName)},</p><p>für Sie wurde ein Zugang zum Familienkonto bei ${escapeHtml(club)} angelegt.</p><p>Bitte kopieren Sie diese Adresse in den Browser und legen Sie Ihr Passwort fest:</p><p>${href}</p><p>Der Link gilt 48 Stunden.</p>${signature.html}`;
  return sendMail({ to, subject, text, html });
}

export async function sendPasswordResetEmail(to: string, resetUrl: string) {
  const club = await clubMailName();
  const signature = await clubMailSignature();
  const subject = `Passwort zurücksetzen – ${club}`;
  const text = `Guten Tag,\n\nSie haben ein neues Passwort für ${club} angefordert. Kopieren Sie diese Adresse in den Browser und legen Sie ein neues Passwort fest:\n${resetUrl}\n\nDer Link gilt ${PASSWORD_RESET_HOURS} Stunden. Wenn Sie das nicht waren, können Sie diese E-Mail ignorieren.\n\n${signature.text}`;
  const href = escapeHtml(resetUrl);
  const html = `<p>Guten Tag,</p><p>Sie haben ein neues Passwort für ${escapeHtml(club)} angefordert. Kopieren Sie diese Adresse in den Browser und legen Sie ein neues Passwort fest:</p><p>${href}</p><p>Der Link gilt ${PASSWORD_RESET_HOURS} Stunden. Wenn Sie das nicht waren, können Sie diese E-Mail ignorieren.</p>${signature.html}`;
  return sendMail({ to, subject, text, html });
}

export async function passwordResetLink(token: string, nextPath?: string) {
  const { getAppUrl } = await import("@/lib/stripe");
  const appUrl = await getAppUrl();
  const params = new URLSearchParams();
  params.set("token", token);
  if (nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")) {
    params.set("next", nextPath);
  }
  return `${appUrl}/passwort-zuruecksetzen?${params.toString()}`;
}

export async function verificationLink(
  token: string,
  nextPath?: string,
  clubSlug?: string,
) {
  const { getAppUrl } = await import("@/lib/stripe");
  const { clubPublicUrl, supportsClubSubdomains } = await import("@/lib/tenant");
  const slug = clubSlug?.trim().toLowerCase() ?? "";
  const validSlug = Boolean(slug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug));
  const onClubHost = validSlug && supportsClubSubdomains();
  // Neue Vereins-Admins wie bei der normalen Registrierung auf die Club-URL lenken.
  const appUrl = onClubHost ? clubPublicUrl(slug) : await getAppUrl();
  // Pfad statt Query-Token: Mail-Programme schneiden JWTs an „.“ ab und verlieren &‑Parameter.
  const url = `${appUrl}/bestaetigen/${encodeURIComponent(token)}`;
  const params = new URLSearchParams();
  if (
    nextPath &&
    nextPath.startsWith("/") &&
    !nextPath.startsWith("//") &&
    nextPath !== "/konto/familie"
  ) {
    params.set("next", nextPath);
  }
  if (validSlug && !onClubHost) {
    params.set("club", slug);
  }
  const query = params.toString();
  return query ? `${url}?${query}` : url;
}

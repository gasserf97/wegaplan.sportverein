"use server";

import { MARKETING_BRAND, MARKETING_CONTACT_EMAIL } from "@/lib/marketing";
import { isMailConfigured, isSendableEmail, sendMail } from "@/lib/mail";
import { resolveRequestHost } from "@/lib/tenant";

export type MarketingContactState = {
  ok: boolean;
  message?: string;
};

function readString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function submitMarketingContactAction(
  _prev: MarketingContactState,
  formData: FormData,
): Promise<MarketingContactState> {
  const host = await resolveRequestHost();
  if (host.kind !== "platform") {
    return { ok: false, message: "Formular nur auf der Plattform verfügbar." };
  }

  // Honeypot
  if (readString(formData, "company")) {
    return { ok: true, message: "Danke – wir melden uns in Kürze." };
  }

  const name = readString(formData, "name");
  const email = readString(formData, "email");
  const club = readString(formData, "club");
  const message = readString(formData, "message");

  if (!name || name.length < 2) {
    return { ok: false, message: "Bitte einen Namen angeben." };
  }
  if (!isSendableEmail(email)) {
    return { ok: false, message: "Bitte eine gültige E-Mail angeben." };
  }
  if (!message || message.length < 10) {
    return { ok: false, message: "Bitte eine etwas ausführlichere Nachricht schreiben." };
  }

  if (!isMailConfigured()) {
    return {
      ok: false,
      message: `Mail ist gerade nicht konfiguriert. Schreib uns direkt an ${MARKETING_CONTACT_EMAIL}.`,
    };
  }

  const subject = `${MARKETING_BRAND}-Anfrage von ${name}${club ? ` (${club})` : ""}`;
  const text = [
    `Name: ${name}`,
    `E-Mail: ${email}`,
    club ? `Verein: ${club}` : null,
    "",
    message,
  ]
    .filter(Boolean)
    .join("\n");

  const result = await sendMail(
    {
      to: MARKETING_CONTACT_EMAIL,
      subject,
      text: `${text}\n\nAntwort an: ${email}`,
      html: `<pre style="font-family:ui-sans-serif,system-ui,sans-serif;white-space:pre-wrap">${`${text}\n\nAntwort an: ${email}`
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")}</pre>`,
    },
    { platformOnly: true },
  );

  if (!result.sent) {
    return {
      ok: false,
      message: `Senden fehlgeschlagen. Bitte direkt an ${MARKETING_CONTACT_EMAIL} schreiben.`,
    };
  }

  return { ok: true, message: "Danke – wir melden uns in Kürze." };
}

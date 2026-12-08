import { platformDomain } from "@/lib/host";

export const MARKETING_BRAND = "wegaClub";
export const MARKETING_COMPANY = "wegaPlan GmbH";
export const MARKETING_TAGLINE =
  "Vereinssoftware für Sportvereine – Mitglieder, Kurse und Plätze online.";
export const MARKETING_DESCRIPTION =
  "wegaClub ist die Vereinssoftware für Sportvereine: Mitgliederverwaltung, Kursanmeldungen, Mitgliedschaften, Platzbuchung und Zahlungen – inkl. automatischer Einzahlungsbestätigungen und Mitgliedskarten per E-Mail.";
export const MARKETING_CONTACT_EMAIL = "info@wegaplan.com";
export const MARKETING_CONTACT_PHONE_IT = "+39 366 123 7571";
export const MARKETING_CONTACT_PHONE_DE = "+49 151 24051882";
export const MARKETING_CONTACT_PERSON = {
  name: "Fabian Gasser",
  role: "Gründer, wegaPlan GmbH",
  imageSrc: "/fabian-gasser.jpg",
  imageAlt:
    "Fabian Gasser, Gründer von wegaPlan, lächelnd vor einem Fenster",
  imageWidth: 1080,
  imageHeight: 1080,
} as const;
export const MARKETING_ADDRESS_LINES = [
  "wegaPlan GmbH",
  "Eschenrieder Straße 17",
  "81249 München",
  "Deutschland",
] as const;

/** Öffentlicher Demo-Sportverein auf dem wegaplan-Dienst. */
export const MARKETING_DEMO_CLUB_URL = "https://demo.wegaclub.com";
export const MARKETING_DEMO_CLUB_LABEL = "Demo-Verein ansehen";
export const MARKETING_DEMO_CLUB_NAME = "ASC Lajen Raiffeisen";
export const MARKETING_DEMO_CLUB_HOST = "demo.wegaclub.com";

/** Öffentliche Origin der Marketing-Site (ohne Request-Header). */
export function marketingOrigin() {
  const domain = platformDomain();
  if (domain && domain !== "0.0.0.0") {
    if (domain === "onrender.com" || domain.endsWith(".onrender.com")) {
      return `https://${domain}`;
    }
    return `https://www.${domain.replace(/^www\./, "")}`;
  }
  return "https://www.wegaclub.com";
}

/** Öffentliche Marketing-Pfade auf der Betreiber-Domain. */
export const MARKETING_PATHS = [
  "/",
  "/funktionen",
  "/preise",
  "/kontakt",
  "/impressum",
  "/datenschutz",
] as const;

export type MarketingPath = (typeof MARKETING_PATHS)[number];

export function isMarketingPath(pathname: string) {
  const path = pathname.split("?")[0] || "/";
  if (path === "/") return true;
  return MARKETING_PATHS.some(
    (entry) => entry !== "/" && (path === entry || path.startsWith(`${entry}/`)),
  );
}

/** Metadaten-Routen und öffentliche Assets ohne Vereins-Kontext. */
export function isPlatformPublicPath(pathname: string) {
  const path = pathname.split("?")[0] || "/";
  if (isMarketingPath(path)) return true;
  if (path.startsWith("/opengraph-image")) return true;
  if (path.startsWith("/twitter-image")) return true;
  if (path === "/icon" || path.startsWith("/icon/")) return true;
  if (path === "/apple-icon" || path.startsWith("/apple-icon")) return true;
  if (path === "/favicon.ico") return true;
  if (path === "/apple-touch-icon.png") return true;
  if (path.startsWith("/wegaclub-")) return true;
  return false;
}

export function marketingSiteUrl(pathname: MarketingPath | string = "/") {
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`;
  if (path === "/") return marketingOrigin();
  return `${marketingOrigin()}${path}`;
}

export function marketingCanonicalHost() {
  return new URL(marketingOrigin()).host;
}

export const MARKETING_NAV = [
  { href: "/funktionen", label: "Funktionen" },
  { href: "/preise", label: "Preise" },
  { href: "/kontakt", label: "Kontakt" },
] as const;

export const MARKETING_FEATURES = [
  {
    slug: "mitglieder",
    title: "Mitgliederverwaltung",
    summary:
      "Stammdaten, Familie, Rollen und Sektions-Admins – aktuell, ohne doppelte Excel-Listen.",
    keywords: ["Mitgliederverwaltung Sportverein", "Vereinsverwaltung online"],
  },
  {
    slug: "kurse",
    title: "Kursanmeldungen",
    summary:
      "Kurse veröffentlichen, Wartelisten führen und Anmeldungen samt Dokumenten digital sammeln.",
    keywords: ["Kursanmeldung online", "Kursverwaltung Verein"],
  },
  {
    slug: "mitgliedschaften",
    title: "Mitgliedschaften & Beiträge",
    summary:
      "Vereinsbeitrag, Saisonkarten und Zusatzmitgliedschaften inkl. Verlängerung – Mitgliedskarte und Beitragsbestätigung gehen automatisch an die Mitglieder.",
    keywords: ["Mitgliedsbeitrag online", "Saisonkarte Verein", "Mitgliedskarte E-Mail"],
  },
  {
    slug: "plaetze",
    title: "Platz- & Fuhrparkbuchung",
    summary:
      "Tennis- und Volleyballplätze sowie Vereinsfahrzeuge online reservieren – mit klaren Regeln.",
    keywords: ["Tennisplatz buchen Software", "Platzreservierung Verein"],
  },
  {
    slug: "zahlungen",
    title: "Zahlungen mit Stripe",
    summary:
      "Kartenzahlung und Überweisung pro Sektion, Auszahlungen über Stripe Connect – nach Freischaltung erhält jedes Mitglied automatisch die Einzahlungsbestätigung.",
    keywords: ["Vereinsbeitrag Stripe", "Online-Zahlung Sportverein", "Einzahlungsbestätigung"],
  },
  {
    slug: "belege",
    title: "Automatische Belege & Karten",
    summary:
      "Einzahlungsbestätigungen für die Steuererklärung, Kursbestätigungen und digitale Mitgliedskarten werden den Mitgliedern per E-Mail zugestellt – ohne manuellen Versand im Vorstand.",
    keywords: [
      "Einzahlungsbestätigung Verein",
      "Mitgliedskarte per E-Mail",
      "Steuererklärung Vereinsbeitrag",
    ],
  },
  {
    slug: "mehrsprachig",
    title: "Deutsch & Italienisch",
    summary:
      "Gebaut für Südtirol und mehrsprachige Vereine: Oberfläche und Bestätigungen in DE und IT.",
    keywords: ["Vereinssoftware Südtirol", "software società sportive"],
  },
] as const;

export const MARKETING_STEPS = [
  {
    step: "01",
    title: "Verein anlegen",
    text: "Wir richten euren Club mit eigener Subdomain ein – Branding, Sektionen und Module inklusive.",
  },
  {
    step: "02",
    title: "Angebote freischalten",
    text: "Mitglieder, Kurse, Mitgliedschaften und Plätze pflegt ihr selbst – ohne IT-Projekt.",
  },
  {
    step: "03",
    title: "Mitglieder bedienen sich",
    text: "Registrierung, Zahlung und Buchung laufen online. Der Vorstand behält den Überblick.",
  },
] as const;

export const MARKETING_FAQS = [
  {
    question: "Was ist wegaClub?",
    answer:
      "wegaClub ist die Vereinssoftware von wegaPlan für Sportvereine. Mitglieder verwalten, Kurse und Mitgliedschaften verkaufen, Plätze reservieren und online bezahlen – in einer Plattform.",
  },
  {
    question: "Für wen eignet sich wegaClub?",
    answer:
      "Für Sportvereine mit Sektionen, Kursbetrieb und Platzbuchung – besonders in Südtirol und im deutsch-italienischen Raum. Ob Tennis, Volleyball oder Mehrspartenverein.",
  },
  {
    question: "Erhalten Mitglieder automatisch Belege und Mitgliedskarten?",
    answer:
      "Ja. Nach Zahlung bzw. Freischaltung versendet wegaClub Einzahlungsbestätigungen (z. B. für die Steuererklärung), Kursbestätigungen und digitale Mitgliedskarten per E-Mail an die Mitglieder. Bei Familienmitgliedern ohne eigene E-Mail gehen die Dokumente an das Familienkonto. Der Vorstand muss nichts einzeln verschicken.",
  },
  {
    question: "Braucht der Verein eine eigene Website?",
    answer:
      "Jeder Verein erhält eine eigene Adresse unter wegaplan (z. B. verein.wegaclub.com) und kann optional eine eigene Domain anbinden. Die Mitglieder-App läuft direkt im Browser und als PWA.",
  },
  {
    question: "Kann man wegaClub vorher ausprobieren?",
    answer:
      "Ja. Den Demo-Verein ASC Lajen Raiffeisen erreicht ihr unter demo.wegaclub.com – mit Demozugängen auf der Startseite. Für euren eigenen Verein schreibt kurz an info@wegaplan.com.",
  },
  {
    question: "Wie starten wir?",
    answer:
      "Schreib uns kurz unter info@wegaplan.com. Wir richten den Verein ein, zeigen euch die Demo und begleiten den Go-live – persönlich, ohne Callcenter.",
  },
] as const;

import {
  MARKETING_ADDRESS_LINES,
  MARKETING_BRAND,
  MARKETING_COMPANY,
  MARKETING_CONTACT_EMAIL,
} from "@/lib/marketing";

export function getMarketingPrivacyContent() {
  return {
    title: "Datenschutzerklärung",
    updatedLabel: "Stand",
    updatedAt: "6. Dezember 2026",
    intro: [
      `Diese Datenschutzerklärung gilt für die öffentliche Website von ${MARKETING_BRAND} unter der Betreiber-Domain (z. B. www.wegaclub.com). Verantwortliche Stelle ist die ${MARKETING_COMPANY}.`,
      "Für die jeweilige Vereinsplattform (Subdomain oder eigene Domain eines Clubs) gilt die Datenschutzerklärung des jeweiligen Vereins.",
    ],
    sections: [
      {
        heading: "1. Verantwortlicher",
        paragraphs: [
          `${MARKETING_ADDRESS_LINES.join(", ")}. E-Mail: ${MARKETING_CONTACT_EMAIL}.`,
        ],
      },
      {
        heading: "2. Hosting und Logdaten",
        paragraphs: [
          "Beim Aufruf der Website werden technisch notwendige Verbindungsdaten (z. B. IP-Adresse, Zeitpunkt, angeforderte Ressource, User-Agent) in Server-Logs verarbeitet, um den Betrieb, die Sicherheit und die Fehleranalyse sicherzustellen. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO.",
        ],
      },
      {
        heading: "3. Kontaktanfragen",
        paragraphs: [
          `Wenn Sie das Kontaktformular nutzen oder uns an ${MARKETING_CONTACT_EMAIL} schreiben, verarbeiten wir die von Ihnen angegebenen Daten zur Bearbeitung der Anfrage. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b bzw. lit. f DSGVO.`,
        ],
      },
      {
        heading: "4. Cookies",
        paragraphs: [
          "Auf der Marketing-Website setzen wir keine Tracking- oder Werbe-Cookies. Technisch notwendige Cookies können für den Betreiber-Login unter /vereine erforderlich sein.",
        ],
      },
      {
        heading: "5. Ihre Rechte",
        paragraphs: [
          "Sie haben das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit sowie Widerspruch gegen Verarbeitungen auf Basis berechtigter Interessen. Außerdem besteht ein Beschwerderecht bei einer Aufsichtsbehörde.",
        ],
      },
    ],
  };
}

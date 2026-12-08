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
    updatedAt: "8. Dezember 2026",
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
        heading: "4. Reichweitenmessung (Google Analytics)",
        paragraphs: [
          "Auf der Marketing-Website nutzen wir Google Analytics 4 (Google Ireland Limited / Google LLC), um die Nutzung der Website anonymisiert auszuwerten und unsere Angebote zu verbessern. Dabei können Cookies bzw. ähnliche Technologien gesetzt und Nutzungsdaten (z. B. gekürzte IP-Adresse, Seitenaufrufe, Gerät-/Browserinformationen) an Google übermittelt werden. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an Reichweitenanalyse) bzw., soweit erforderlich, Ihre Einwilligung nach Art. 6 Abs. 1 lit. a DSGVO.",
          "Weitere Informationen: https://policies.google.com/privacy. Sie können die Erfassung durch Browser-Einstellungen oder das Google-Browser-Add-on zur Deaktivierung von Google Analytics einschränken.",
        ],
      },
      {
        heading: "5. Cookies",
        paragraphs: [
          "Neben technisch notwendigen Cookies (z. B. für den Betreiber-Login unter /vereine) können im Rahmen von Google Analytics Analyse-Cookies gesetzt werden. Details siehe Abschnitt 4.",
        ],
      },
      {
        heading: "6. Ihre Rechte",
        paragraphs: [
          "Sie haben das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit sowie Widerspruch gegen Verarbeitungen auf Basis berechtigter Interessen. Außerdem besteht ein Beschwerderecht bei einer Aufsichtsbehörde.",
        ],
      },
    ],
  };
}

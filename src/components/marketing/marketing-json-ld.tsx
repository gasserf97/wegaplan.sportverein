import {
  MARKETING_ADDRESS_LINES,
  MARKETING_BRAND,
  MARKETING_COMPANY,
  MARKETING_CONTACT_EMAIL,
  MARKETING_CONTACT_PHONE_DE,
  MARKETING_CONTACT_PHONE_IT,
  MARKETING_DESCRIPTION,
  MARKETING_FAQS,
  MARKETING_FEATURES,
  marketingOrigin,
  marketingSiteUrl,
} from "@/lib/marketing";

export function MarketingJsonLd({
  page = "home",
}: {
  page?: "home" | "funktionen" | "preise" | "kontakt";
}) {
  const origin = marketingOrigin();
  const organization = {
    "@type": "Organization",
    "@id": `${origin}/#organization`,
    name: MARKETING_COMPANY,
    url: "https://wegaplan.com",
    email: MARKETING_CONTACT_EMAIL,
    telephone: [MARKETING_CONTACT_PHONE_IT, MARKETING_CONTACT_PHONE_DE],
    address: {
      "@type": "PostalAddress",
      streetAddress: MARKETING_ADDRESS_LINES[1],
      postalCode: "81249",
      addressLocality: "München",
      addressCountry: "DE",
    },
    brand: {
      "@type": "Brand",
      name: MARKETING_BRAND,
    },
  };

  const software = {
    "@type": "SoftwareApplication",
    "@id": `${origin}/#software`,
    name: MARKETING_BRAND,
    applicationCategory: "BusinessApplication",
    applicationSubCategory: "Vereinssoftware",
    operatingSystem: "Web",
    url: origin,
    description: MARKETING_DESCRIPTION,
    inLanguage: ["de", "it"],
    provider: { "@id": `${origin}/#organization` },
    offers: {
      "@type": "Offer",
      url: marketingSiteUrl("/preise"),
      priceCurrency: "EUR",
      availability: "https://schema.org/InStock",
      description: "Persönliches Angebot für Sportvereine",
    },
    featureList: MARKETING_FEATURES.map((feature) => feature.title),
  };

  const website = {
    "@type": "WebSite",
    "@id": `${origin}/#website`,
    url: origin,
    name: MARKETING_BRAND,
    description: MARKETING_DESCRIPTION,
    publisher: { "@id": `${origin}/#organization` },
    inLanguage: "de-DE",
  };

  const graph: Record<string, unknown>[] = [organization, software, website];

  if (page === "home") {
    graph.push({
      "@type": "FAQPage",
      "@id": `${origin}/#faq`,
      mainEntity: MARKETING_FAQS.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    });
  }

  const payload = {
    "@context": "https://schema.org",
    "@graph": graph,
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(payload) }}
    />
  );
}

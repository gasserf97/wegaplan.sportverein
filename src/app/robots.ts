import type { MetadataRoute } from "next";
import { marketingOrigin, marketingSiteUrl } from "@/lib/marketing";

export default function robots(): MetadataRoute.Robots {
  const origin = marketingOrigin();
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/funktionen", "/preise", "/kontakt", "/impressum", "/datenschutz"],
        disallow: [
          "/vereine",
          "/admin",
          "/api",
          "/anmelden",
          "/registrieren",
          "/konto",
          "/zahlung",
          "/autos",
          "/tennisplatz",
          "/volleyballplatz",
          "/kurse",
          "/abos",
          "/bestaetigen",
          "/passwort-vergessen",
          "/passwort-zuruecksetzen",
        ],
      },
    ],
    sitemap: marketingSiteUrl("/sitemap.xml"),
    host: origin.replace(/^https?:\/\//, ""),
  };
}

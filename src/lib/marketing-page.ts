import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  MARKETING_BRAND,
  MARKETING_DESCRIPTION,
  marketingCanonicalHost,
  marketingOrigin,
  marketingSiteUrl,
  type MarketingPath,
} from "@/lib/marketing";
import { resolveRequestHost } from "@/lib/tenant";

export async function requireMarketingHost() {
  const host = await resolveRequestHost();
  if (host.kind !== "platform") notFound();
  return host;
}

export function marketingMetadata(input: {
  title: string;
  description?: string;
  path: MarketingPath | string;
}): Metadata {
  const description = input.description ?? MARKETING_DESCRIPTION;
  const url = marketingSiteUrl(input.path);
  const title =
    input.path === "/"
      ? `${MARKETING_BRAND} – ${input.title}`
      : `${input.title} · ${MARKETING_BRAND}`;

  return {
    title: {
      absolute: title,
    },
    description,
    applicationName: MARKETING_BRAND,
    metadataBase: new URL(marketingOrigin()),
    alternates: {
      canonical: url,
    },
    openGraph: {
      type: "website",
      locale: "de_DE",
      url,
      siteName: MARKETING_BRAND,
      title,
      description,
      images: [
        {
          url: "/opengraph-image",
          width: 1200,
          height: 630,
          alt: `${MARKETING_BRAND} – Vereinssoftware für Sportvereine`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/opengraph-image"],
    },
    robots: {
      index: true,
      follow: true,
    },
    other: {
      "geo.region": "EU",
    },
    icons: {
      icon: [
        { url: "/wegaclub-icon-48.png", sizes: "48x48", type: "image/png" },
        { url: "/wegaclub-icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/wegaclub-icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      shortcut: [{ url: "/wegaclub-favicon.ico" }],
      apple: [{ url: "/wegaclub-apple-touch-icon.png", sizes: "180x180" }],
    },
  };
}

export function marketingHostLabel() {
  return marketingCanonicalHost();
}

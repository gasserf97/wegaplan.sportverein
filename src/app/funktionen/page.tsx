import type { Metadata } from "next";
import Link from "next/link";
import { MarketingJsonLd } from "@/components/marketing/marketing-json-ld";
import { MarketingShell } from "@/components/marketing/marketing-shell";
import {
  MARKETING_DEMO_CLUB_LABEL,
  MARKETING_DEMO_CLUB_URL,
  MARKETING_FEATURES,
} from "@/lib/marketing";
import {
  marketingMetadata,
  requireMarketingHost,
} from "@/lib/marketing-page";

export async function generateMetadata(): Promise<Metadata> {
  await requireMarketingHost();
  return marketingMetadata({
    title: "Funktionen der Vereinssoftware",
    description:
      "Mitgliederverwaltung, Kursanmeldungen, Mitgliedschaften, Platzbuchung, Stripe-Zahlungen sowie automatische Einzahlungsbestätigungen und Mitgliedskarten per E-Mail: alle Funktionen von wegaClub im Überblick.",
    path: "/funktionen",
  });
}

export default async function FunktionenPage() {
  await requireMarketingHost();

  return (
    <MarketingShell activePath="/funktionen">
      <MarketingJsonLd page="funktionen" />
      <main className="marketing-width py-20">
        <p className="text-sm font-semibold tracking-[0.2em] text-[var(--wc-pine)] uppercase">
          Funktionen
        </p>
        <h1 className="mt-3 max-w-3xl font-[family-name:var(--font-marketing)] text-5xl font-bold tracking-tight sm:text-6xl">
          Vereinssoftware mit Fokus auf den Sportalltag
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-[color:color-mix(in_oklab,var(--wc-ink)_68%,transparent)] sm:text-xl">
          wegaClub verbindet Verwaltung und Mitgliederportal. Admins pflegen
          Sektionen und Angebote, Mitglieder erledigen Anmeldung, Zahlung und
          Buchung selbst – und erhalten automatisch Einzahlungsbestätigungen,
          Kursbestätigungen und digitale Mitgliedskarten per E-Mail.
        </p>

        <div className="mt-14 space-y-14">
          {MARKETING_FEATURES.map((feature) => (
            <article
              key={feature.slug}
              id={feature.slug}
              className="grid gap-4 border-t border-[var(--wc-ink)]/10 pt-8 md:grid-cols-[0.9fr_1.1fr]"
            >
              <h2 className="font-[family-name:var(--font-marketing)] text-3xl font-bold sm:text-4xl">
                {feature.title}
              </h2>
              <div>
                <p className="text-lg leading-8 text-[color:color-mix(in_oklab,var(--wc-ink)_72%,transparent)]">
                  {feature.summary}
                </p>
              </div>
            </article>
          ))}
        </div>

        <div className="mt-16 flex flex-wrap gap-3">
          <a
            href={MARKETING_DEMO_CLUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-14 items-center rounded-md bg-[var(--wc-signal)] px-6 text-lg font-semibold text-white"
          >
            {MARKETING_DEMO_CLUB_LABEL}
          </a>
          <Link
            href="/preise"
            className="inline-flex h-14 items-center rounded-md border border-[var(--wc-ink)]/15 px-6 text-lg font-semibold"
          >
            Zu den Preisen
          </Link>
          <Link
            href="/kontakt"
            className="inline-flex h-14 items-center rounded-md border border-[var(--wc-ink)]/15 px-6 text-lg font-semibold"
          >
            Demo anfragen
          </Link>
        </div>
      </main>
    </MarketingShell>
  );
}

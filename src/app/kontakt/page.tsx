import type { Metadata } from "next";
import { MarketingContactForm } from "@/components/marketing/marketing-contact-form";
import { MarketingJsonLd } from "@/components/marketing/marketing-json-ld";
import { MarketingShell } from "@/components/marketing/marketing-shell";
import {
  MARKETING_ADDRESS_LINES,
  MARKETING_CONTACT_EMAIL,
  MARKETING_CONTACT_PHONE_DE,
  MARKETING_CONTACT_PHONE_IT,
} from "@/lib/marketing";
import {
  marketingMetadata,
  requireMarketingHost,
} from "@/lib/marketing-page";

export async function generateMetadata(): Promise<Metadata> {
  await requireMarketingHost();
  return marketingMetadata({
    title: "Kontakt & Demo",
    description:
      "Demo von wegaClub anfragen: schreibt an info@wegaplan.com oder nutzt das Kontaktformular – wir melden uns persönlich.",
    path: "/kontakt",
  });
}

export default async function KontaktPage() {
  await requireMarketingHost();

  return (
    <MarketingShell activePath="/kontakt">
      <MarketingJsonLd page="kontakt" />
      <main className="mx-auto grid w-full max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <p className="text-sm font-semibold tracking-[0.2em] text-[var(--wc-pine)] uppercase">
            Kontakt
          </p>
          <h1 className="mt-3 font-[family-name:var(--font-marketing)] text-5xl font-bold tracking-tight sm:text-6xl">
            Lass uns euren Verein digital aufsetzen
          </h1>
          <p className="mt-5 text-lg leading-8 text-[color:color-mix(in_oklab,var(--wc-ink)_68%,transparent)] sm:text-xl">
            Erzähl kurz von Mitgliedern, Sektionen und was euch heute Zeit
            kostet. Wir melden uns mit Terminvorschlag für eine Demo.
          </p>

          <dl className="mt-10 space-y-5 text-base">
            <div>
              <dt className="font-semibold">E-Mail</dt>
              <dd className="mt-1">
                <a
                  href={`mailto:${MARKETING_CONTACT_EMAIL}`}
                  className="text-[var(--wc-pine)] underline-offset-4 hover:underline"
                >
                  {MARKETING_CONTACT_EMAIL}
                </a>
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Telefon</dt>
              <dd className="mt-1 space-y-1">
                <a
                  href={`tel:${MARKETING_CONTACT_PHONE_IT.replace(/\s/g, "")}`}
                  className="block hover:underline"
                >
                  IT {MARKETING_CONTACT_PHONE_IT}
                </a>
                <a
                  href={`tel:${MARKETING_CONTACT_PHONE_DE.replace(/\s/g, "")}`}
                  className="block hover:underline"
                >
                  DE {MARKETING_CONTACT_PHONE_DE}
                </a>
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Adresse</dt>
              <dd className="mt-1 leading-6 text-[color:color-mix(in_oklab,var(--wc-ink)_68%,transparent)]">
                {MARKETING_ADDRESS_LINES.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-[var(--wc-ink)]/10 bg-[var(--wc-panel)] p-6 sm:p-8">
          <h2 className="font-[family-name:var(--font-marketing)] text-3xl font-bold">
            Nachricht senden
          </h2>
          <p className="mt-2 text-base text-[color:color-mix(in_oklab,var(--wc-ink)_65%,transparent)]">
            Pflichtfelder reichen – wir brauchen keine langen Briefings.
          </p>
          <div className="mt-6">
            <MarketingContactForm />
          </div>
        </div>
      </main>
    </MarketingShell>
  );
}

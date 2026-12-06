import type { Metadata } from "next";
import { MarketingShell } from "@/components/marketing/marketing-shell";
import {
  MARKETING_ADDRESS_LINES,
  MARKETING_BRAND,
  MARKETING_COMPANY,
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
    title: "Impressum",
    description: `Impressum von ${MARKETING_BRAND} – betrieben von ${MARKETING_COMPANY}.`,
    path: "/impressum",
  });
}

export default async function ImpressumPage() {
  await requireMarketingHost();

  return (
    <MarketingShell activePath="/impressum">
      <main className="mx-auto w-full max-w-3xl px-4 py-20 sm:px-6">
        <p className="text-sm font-semibold tracking-[0.2em] text-[var(--wc-pine)] uppercase">
          Rechtliches
        </p>
        <h1 className="mt-3 font-[family-name:var(--font-marketing)] text-5xl font-bold tracking-tight sm:text-6xl">
          Impressum
        </h1>

        <div className="mt-10 space-y-8 text-base leading-8 text-[color:color-mix(in_oklab,var(--wc-ink)_75%,transparent)]">
          <section>
            <h2 className="font-heading text-2xl text-[var(--wc-ink)]">
              Angaben gemäß § 5 TMG
            </h2>
            <p className="mt-3">
              {MARKETING_ADDRESS_LINES.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </p>
          </section>

          <section>
            <h2 className="font-heading text-2xl text-[var(--wc-ink)]">Kontakt</h2>
            <p className="mt-3">
              E-Mail:{" "}
              <a
                href={`mailto:${MARKETING_CONTACT_EMAIL}`}
                className="text-[var(--wc-pine)] underline-offset-4 hover:underline"
              >
                {MARKETING_CONTACT_EMAIL}
              </a>
              <br />
              Telefon IT: {MARKETING_CONTACT_PHONE_IT}
              <br />
              Telefon DE: {MARKETING_CONTACT_PHONE_DE}
            </p>
          </section>

          <section>
            <h2 className="font-heading text-2xl text-[var(--wc-ink)]">
              Produkt
            </h2>
            <p className="mt-3">
              {MARKETING_BRAND} ist die Vereinssoftware-Plattform der{" "}
              {MARKETING_COMPANY}. Die jeweiligen Vereinsauftritte unter
              Subdomains werden im Auftrag des jeweiligen Vereins betrieben; für
              Inhalte und Mitgliederdaten ist der Verein verantwortlich, soweit
              gesetzlich vorgesehen.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-2xl text-[var(--wc-ink)]">
              Haftung für Inhalte
            </h2>
            <p className="mt-3">
              Als Diensteanbieter sind wir für eigene Inhalte auf diesen Seiten
              nach den allgemeinen Gesetzen verantwortlich. Für Inhalte von
              Vereinsmandanten sowie externe Links übernehmen wir keine Gewähr.
            </p>
          </section>
        </div>
      </main>
    </MarketingShell>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { MarketingJsonLd } from "@/components/marketing/marketing-json-ld";
import { MarketingShell } from "@/components/marketing/marketing-shell";
import {
  marketingMetadata,
  requireMarketingHost,
} from "@/lib/marketing-page";

export async function generateMetadata(): Promise<Metadata> {
  await requireMarketingHost();
  return marketingMetadata({
    title: "Preise für Sportvereine",
    description:
      "Transparente Preise für wegaClub: persönliches Angebot je nach Vereinsgröße, Modulen und Zahlungsvolumen – ohne versteckte Setup-Fallen.",
    path: "/preise",
  });
}

export default async function PreisePage() {
  await requireMarketingHost();

  return (
    <MarketingShell activePath="/preise">
      <MarketingJsonLd page="preise" />
      <main className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
        <p className="text-sm font-semibold tracking-[0.2em] text-[var(--wc-pine)] uppercase">
          Preise
        </p>
        <h1 className="mt-3 max-w-3xl font-[family-name:var(--font-marketing)] text-5xl font-bold tracking-tight sm:text-6xl">
          Fairer Preis für euren Verein
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-[color:color-mix(in_oklab,var(--wc-ink)_68%,transparent)] sm:text-xl">
          Jeder Sportverein ist anders: Mitgliederzahl, Sektionen, Platzbuchung,
          Kursvolumen. Deshalb gibt es kein Einheitsabo von der Stange – sondern
          ein klares Angebot nach einem kurzen Gespräch.
        </p>

        <ul className="mt-12 grid gap-8 border-t border-[var(--wc-ink)]/10 pt-10 md:grid-cols-3">
          {[
            {
              title: "Hosting inklusive",
              text: "Betrieb, Updates und Backups liegen bei uns. Keine eigene Server-Administration nötig.",
            },
            {
              title: "Module nach Bedarf",
              text: "Tennis, Volleyball, Fuhrpark und Zahlungen schaltet ihr nur ein, wenn ihr sie braucht.",
            },
            {
              title: "Persönlicher Support",
              text: "Ihr sprecht mit dem Team hinter wegaPlan – nicht mit einem anonymen Ticket-Center.",
            },
          ].map((item) => (
            <li key={item.title}>
              <h2 className="font-[family-name:var(--font-marketing)] text-2xl font-bold">
                {item.title}
              </h2>
              <p className="mt-3 text-base leading-7 text-[color:color-mix(in_oklab,var(--wc-ink)_68%,transparent)] sm:text-lg sm:leading-8">
                {item.text}
              </p>
            </li>
          ))}
        </ul>

        <section className="mt-16 max-w-2xl">
          <h2 className="font-[family-name:var(--font-marketing)] text-3xl font-bold">
            So entsteht euer Angebot
          </h2>
          <ol className="mt-6 space-y-4 text-base leading-7 text-[color:color-mix(in_oklab,var(--wc-ink)_72%,transparent)] sm:text-lg sm:leading-8">
            <li>
              <strong className="text-[var(--wc-ink)]">1.</strong> Kurz euren
              Verein und die gewünschten Module schildern.
            </li>
            <li>
              <strong className="text-[var(--wc-ink)]">2.</strong> Wir zeigen die
              Demo und klären Go-live, Migration und Zahlungssetup.
            </li>
            <li>
              <strong className="text-[var(--wc-ink)]">3.</strong> Ihr erhaltet
              ein schriftliches Angebot – ohne automatische Abbuchung im Blindflug.
            </li>
          </ol>
        </section>

        <Link
          href="/kontakt"
          className="mt-10 inline-flex h-14 items-center rounded-md bg-[var(--wc-signal)] px-6 text-lg font-semibold text-white"
        >
          Angebot anfragen
        </Link>
      </main>
    </MarketingShell>
  );
}

import Image from "next/image";
import Link from "next/link";
import { MarketingJsonLd } from "@/components/marketing/marketing-json-ld";
import { MarketingLogo } from "@/components/marketing/marketing-logo";
import { MarketingShell } from "@/components/marketing/marketing-shell";
import {
  MARKETING_DEMO_CLUB_HOST,
  MARKETING_DEMO_CLUB_LABEL,
  MARKETING_DEMO_CLUB_NAME,
  MARKETING_DEMO_CLUB_URL,
  MARKETING_FAQS,
  MARKETING_FEATURES,
  MARKETING_STEPS,
  MARKETING_TAGLINE,
} from "@/lib/marketing";

export function MarketingHome() {
  return (
    <MarketingShell activePath="/" overlayHeader>
      <MarketingJsonLd page="home" />

      <section className="marketing-hero relative isolate min-h-svh overflow-hidden">
        <div className="marketing-hero-atmosphere" aria-hidden />
        <div className="marketing-hero-grain" aria-hidden />
        <div className="relative marketing-width grid min-h-svh items-center gap-10 pb-16 pt-28 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:pb-20 lg:pt-24">
          <div className="marketing-reveal space-y-7">
            <MarketingLogo
              variant="dark"
              className="h-16 w-auto sm:h-20 lg:h-24"
              priority
            />
            <h1 className="max-w-3xl text-3xl leading-snug font-medium text-white/95 sm:text-4xl lg:text-5xl">
              Vereinssoftware, die den Sportverein digital führt.
            </h1>
            <p className="max-w-2xl text-lg leading-8 text-white/80 sm:text-xl">
              {MARKETING_TAGLINE} Mitglieder melden sich selbst an, zahlen online
              und buchen Kurse sowie Plätze – der Vorstand behält den Überblick.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href={MARKETING_DEMO_CLUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-14 items-center rounded-md bg-[var(--wc-signal)] px-6 text-base font-semibold text-white transition-transform hover:-translate-y-0.5 sm:text-lg"
              >
                {MARKETING_DEMO_CLUB_LABEL}
              </a>
              <Link
                href="/funktionen"
                className="inline-flex h-14 items-center rounded-md border border-white/30 bg-white/10 px-6 text-base font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 sm:text-lg"
              >
                Funktionen ansehen
              </Link>
              <Link
                href="/kontakt"
                className="inline-flex h-14 items-center rounded-md border border-white/20 px-6 text-base font-semibold text-white/90 transition-colors hover:bg-white/10 sm:text-lg"
              >
                Demo anfragen
              </Link>
            </div>
          </div>

          <div className="marketing-reveal marketing-reveal-delay relative hidden lg:block">
            <a
              href={MARKETING_DEMO_CLUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="marketing-product-stage block transition-transform hover:-translate-y-1"
              aria-label={`${MARKETING_DEMO_CLUB_NAME} öffnen`}
            >
              <div className="marketing-product-window">
                <div className="flex items-center gap-2 border-b border-black/5 px-4 py-3">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
                  <span className="ml-3 text-sm text-[var(--wc-ink)]/50">
                    {MARKETING_DEMO_CLUB_HOST}
                  </span>
                </div>
                <div className="space-y-4 p-5">
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold tracking-[0.18em] text-[var(--wc-pine)] uppercase">
                        {MARKETING_DEMO_CLUB_NAME}
                      </p>
                      <p className="mt-1 font-[family-name:var(--font-marketing)] text-3xl font-bold text-[var(--wc-ink)]">
                        Kurse & Mitgliedschaften
                      </p>
                    </div>
                    <span className="rounded-md bg-[var(--wc-ink)] px-3 py-2 text-sm font-semibold text-white">
                      Öffnen
                    </span>
                  </div>
                  <div className="grid gap-3">
                    {["Tennis Saisonkarte", "Kinderturnen Frühling", "Volleyball Platz 2"].map(
                      (title, index) => (
                        <div
                          key={title}
                          className="flex items-center justify-between gap-3 border-b border-[var(--wc-ink)]/8 py-3 last:border-0"
                        >
                          <div>
                            <p className="text-base font-medium text-[var(--wc-ink)]">
                              {title}
                            </p>
                            <p className="text-sm text-[var(--wc-ink)]/55">
                              {index === 0
                                ? "Mitgliedschaft · online zahlbar"
                                : index === 1
                                  ? "Kurs · Warteliste aktiv"
                                  : "Platz · freie Slots"}
                            </p>
                          </div>
                          <span className="text-sm font-semibold text-[var(--wc-pine)]">
                            Öffnen
                          </span>
                        </div>
                      ),
                    )}
                  </div>
                </div>
              </div>
            </a>
          </div>
        </div>
      </section>

      <section className="marketing-width py-24">
        <p className="text-sm font-semibold tracking-[0.2em] text-[var(--wc-pine)] uppercase">
          Warum wegaClub
        </p>
        <h2 className="mt-3 max-w-2xl font-[family-name:var(--font-marketing)] text-4xl font-bold tracking-tight sm:text-5xl">
          Weniger Verwaltung. Mehr Verein.
        </h2>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-[color:color-mix(in_oklab,var(--wc-ink)_68%,transparent)] sm:text-xl">
          Anmeldungen per Chat, Beiträge auf Papier, Platzbuchungen im Kopf des
          Platzwarts – wegaClub ersetzt das Stückwerk durch eine Plattform, die
          Mitglieder und Vorstand gemeinsam nutzen. Belege für die Steuererklärung
          und Mitgliedskarten gehen automatisch an die Mitglieder.
        </p>
      </section>

      <section className="marketing-width pb-24">
        <div className="grid items-center gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-14">
          <div>
            <p className="text-sm font-semibold tracking-[0.2em] text-[var(--wc-pine)] uppercase">
              Familie
            </p>
            <h2 className="mt-3 font-[family-name:var(--font-marketing)] text-4xl font-bold tracking-tight sm:text-5xl">
              Eine Buchung. Mehrere Familienmitglieder.
            </h2>
            <p className="mt-5 text-lg leading-8 text-[color:color-mix(in_oklab,var(--wc-ink)_68%,transparent)] sm:text-xl">
              Eltern wählen im Familienkonto einfach aus, für wen gebucht wird –
              Kinder und Partner inklusive. Ein Checkout, eine Zahlung, alle
              Bestätigungen und Belege landen automatisch bei den richtigen
              Personen.
            </p>
          </div>
          <figure className="overflow-hidden rounded-2xl border border-[var(--wc-ink)]/10 bg-white shadow-[0_24px_60px_-28px_rgba(16,30,38,0.35)]">
            <Image
              src="/wegaclub-family-booking.jpg"
              alt="Buchung für mehrere Familienmitglieder: Personen auswählen und in einem Schritt bezahlen"
              width={1280}
              height={720}
              className="h-auto w-full"
              sizes="(min-width: 1024px) 560px, 100vw"
            />
            <figcaption className="border-t border-[var(--wc-ink)]/8 px-5 py-3 text-sm text-[color:color-mix(in_oklab,var(--wc-ink)_55%,transparent)]">
              Beispiel: Kurs für Elternteil und Kinder in einer Zahlung buchen
            </figcaption>
          </figure>
        </div>
      </section>

      <section className="border-y border-[color:color-mix(in_oklab,var(--wc-ink)_10%,transparent)] bg-[var(--wc-panel)]">
        <div className="marketing-width py-24">
          <p className="text-sm font-semibold tracking-[0.2em] text-[var(--wc-pine)] uppercase">
            Funktionen
          </p>
          <h2 className="mt-3 max-w-2xl font-[family-name:var(--font-marketing)] text-4xl font-bold tracking-tight sm:text-5xl">
            Alles für den Sportverein – in einem System.
          </h2>
          <ul className="mt-14 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {MARKETING_FEATURES.map((feature) => (
              <li key={feature.slug} className="border-t border-[var(--wc-ink)]/10 pt-6">
                <h3 className="font-[family-name:var(--font-marketing)] text-2xl font-bold">
                  {feature.title}
                </h3>
                <p className="mt-3 text-base leading-7 text-[color:color-mix(in_oklab,var(--wc-ink)_68%,transparent)] sm:text-lg sm:leading-8">
                  {feature.summary}
                </p>
              </li>
            ))}
          </ul>
          <Link
            href="/funktionen"
            className="mt-12 inline-flex text-base font-semibold text-[var(--wc-pine)] underline-offset-4 hover:underline sm:text-lg"
          >
            Alle Funktionen im Detail
          </Link>
        </div>
      </section>

      <section className="marketing-width py-24">
        <p className="text-sm font-semibold tracking-[0.2em] text-[var(--wc-pine)] uppercase">
          So läuft der Start
        </p>
        <h2 className="mt-3 max-w-2xl font-[family-name:var(--font-marketing)] text-4xl font-bold tracking-tight sm:text-5xl">
          In drei Schritten live.
        </h2>
        <ol className="mt-14 grid gap-10 md:grid-cols-3">
          {MARKETING_STEPS.map((item) => (
            <li key={item.step} className="relative">
              <p className="font-[family-name:var(--font-marketing)] text-5xl font-bold text-[var(--wc-signal)]">
                {item.step}
              </p>
              <h3 className="mt-4 text-xl font-semibold sm:text-2xl">{item.title}</h3>
              <p className="mt-3 text-base leading-7 text-[color:color-mix(in_oklab,var(--wc-ink)_68%,transparent)] sm:text-lg sm:leading-8">
                {item.text}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="marketing-cta-band relative overflow-hidden">
        <div className="marketing-cta-glow" aria-hidden />
        <div className="relative marketing-width flex flex-col gap-6 py-24 md:flex-row md:items-end md:justify-between">
          <div className="max-w-xl">
            <h2 className="font-[family-name:var(--font-marketing)] text-4xl font-bold tracking-tight text-white sm:text-5xl">
              Bereit für den digitalen Verein?
            </h2>
            <p className="mt-5 text-lg leading-8 text-white/80 sm:text-xl">
              Schaut euch den Demo-Verein {MARKETING_DEMO_CLUB_NAME} live an
              oder schreibt uns für eine Demo mit euren Sektionen, Kursen und
              Plätzen.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href={MARKETING_DEMO_CLUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-14 shrink-0 items-center rounded-md bg-white px-6 text-lg font-semibold text-[var(--wc-ink)] transition-transform hover:-translate-y-0.5"
            >
              {MARKETING_DEMO_CLUB_LABEL}
            </a>
            <Link
              href="/kontakt"
              className="inline-flex h-14 shrink-0 items-center rounded-md border border-white/40 px-6 text-lg font-semibold text-white transition-colors hover:bg-white/10"
            >
              Kontakt aufnehmen
            </Link>
          </div>
        </div>
      </section>

      <section className="marketing-width py-24">
        <p className="text-sm font-semibold tracking-[0.2em] text-[var(--wc-pine)] uppercase">
          FAQ
        </p>
        <h2 className="mt-3 font-[family-name:var(--font-marketing)] text-4xl font-bold tracking-tight sm:text-5xl">
          Häufige Fragen zur Vereinssoftware
        </h2>
        <div className="mt-12 divide-y divide-[var(--wc-ink)]/10 border-y border-[var(--wc-ink)]/10">
          {MARKETING_FAQS.map((item) => (
            <details key={item.question} className="group py-6">
              <summary className="cursor-pointer list-none text-lg font-semibold marker:content-none sm:text-xl [&::-webkit-details-marker]:hidden">
                <span className="flex items-center justify-between gap-4">
                  {item.question}
                  <span className="text-[var(--wc-pine)] transition-transform group-open:rotate-45">
                    +
                  </span>
                </span>
              </summary>
              <p className="mt-4 max-w-3xl text-base leading-7 text-[color:color-mix(in_oklab,var(--wc-ink)_68%,transparent)] sm:text-lg sm:leading-8">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      </section>
    </MarketingShell>
  );
}

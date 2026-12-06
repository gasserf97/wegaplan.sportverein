import Link from "next/link";
import { MarketingLogo } from "@/components/marketing/marketing-logo";
import {
  MARKETING_BRAND,
  MARKETING_COMPANY,
  MARKETING_CONTACT_EMAIL,
  MARKETING_DEMO_CLUB_LABEL,
  MARKETING_DEMO_CLUB_URL,
  MARKETING_NAV,
} from "@/lib/marketing";

export function MarketingShell({
  children,
  activePath = "/",
  overlayHeader = false,
}: {
  children: React.ReactNode;
  activePath?: string;
  /** Startseite: Header liegt über dem vollflächigen Hero. */
  overlayHeader?: boolean;
}) {
  return (
    <div className="marketing-site min-h-full bg-[var(--wc-bg)] text-[var(--wc-ink)]">
      <a
        href="#inhalt"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2"
      >
        Zum Inhalt springen
      </a>
      <header
        className={
          overlayHeader
            ? "absolute inset-x-0 top-0 z-30 border-b border-white/10 bg-transparent"
            : "relative z-20 border-b border-[color:color-mix(in_oklab,var(--wc-ink)_12%,transparent)] bg-[var(--wc-panel)]/90 backdrop-blur"
        }
      >
        <div className="marketing-width flex items-center justify-between gap-4 py-4">
          <Link
            href="/"
            className="inline-flex items-center"
            aria-label={`${MARKETING_BRAND} Startseite`}
          >
            <MarketingLogo
              variant="mark"
              className="h-9 w-9 sm:hidden"
              priority
            />
            <MarketingLogo
              variant={overlayHeader ? "dark" : "light"}
              className="hidden h-8 w-auto sm:block sm:h-10"
              priority
            />
          </Link>
          <nav aria-label="Hauptnavigation" className="hidden items-center gap-7 md:flex">
            {MARKETING_NAV.map((item) => {
              const active = activePath === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={
                    overlayHeader
                      ? active
                        ? "text-base font-semibold text-white"
                        : "text-base text-white/75 transition-colors hover:text-white"
                      : active
                        ? "text-base font-semibold text-[var(--wc-ink)]"
                        : "text-base text-[color:color-mix(in_oklab,var(--wc-ink)_65%,transparent)] transition-colors hover:text-[var(--wc-ink)]"
                  }
                  aria-current={active ? "page" : undefined}
                >
                  {item.label}
                </Link>
              );
            })}
            <a
              href={MARKETING_DEMO_CLUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center rounded-md bg-[var(--wc-signal)] px-5 text-base font-semibold text-white transition-transform hover:-translate-y-0.5"
            >
              {MARKETING_DEMO_CLUB_LABEL}
            </a>
          </nav>
          <a
            href={MARKETING_DEMO_CLUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center rounded-md bg-[var(--wc-signal)] px-4 text-base font-semibold text-white md:hidden"
          >
            Beispiel
          </a>
        </div>
      </header>

      <div id="inhalt">{children}</div>

      <footer className="border-t border-[color:color-mix(in_oklab,var(--wc-ink)_12%,transparent)] bg-[var(--wc-panel)]">
        <div className="marketing-width grid gap-8 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <MarketingLogo variant="light" className="h-9 w-auto" />
            <p className="mt-4 max-w-sm text-base leading-7 text-[color:color-mix(in_oklab,var(--wc-ink)_65%,transparent)]">
              Vereinssoftware von {MARKETING_COMPANY}. Für Sportvereine, die
              Mitglieder, Kurse und Plätze digital statt in Excel organisieren.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold tracking-[0.18em] text-[var(--wc-pine)] uppercase">
              Produkt
            </p>
            <ul className="mt-3 space-y-2 text-base">
              {MARKETING_NAV.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="hover:underline">
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <a
                  href={MARKETING_DEMO_CLUB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline"
                >
                  {MARKETING_DEMO_CLUB_LABEL}
                </a>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold tracking-[0.18em] text-[var(--wc-pine)] uppercase">
              Rechtliches
            </p>
            <ul className="mt-3 space-y-2 text-base">
              <li>
                <Link href="/impressum" className="hover:underline">
                  Impressum
                </Link>
              </li>
              <li>
                <Link href="/datenschutz" className="hover:underline">
                  Datenschutz
                </Link>
              </li>
              <li>
                <a
                  href={`mailto:${MARKETING_CONTACT_EMAIL}`}
                  className="hover:underline"
                >
                  {MARKETING_CONTACT_EMAIL}
                </a>
              </li>
              <li>
                <Link
                  href="/vereine?betreiber=1"
                  className="text-[color:color-mix(in_oklab,var(--wc-ink)_45%,transparent)] hover:underline"
                >
                  Betreiber-Login
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-[color:color-mix(in_oklab,var(--wc-ink)_10%,transparent)]">
          <p className="marketing-width py-4 text-sm text-[color:color-mix(in_oklab,var(--wc-ink)_50%,transparent)]">
            © {new Date().getFullYear()} {MARKETING_COMPANY}. {MARKETING_BRAND}{" "}
            ist Teil der wegaPlan-Produktfamilie.
          </p>
        </div>
      </footer>
    </div>
  );
}

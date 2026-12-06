import type { Metadata } from "next";
import { MarketingShell } from "@/components/marketing/marketing-shell";
import { getClubBrand } from "@/lib/club-brand";
import { getServerI18n } from "@/lib/i18n";
import {
  marketingMetadata,
} from "@/lib/marketing-page";
import { getMarketingPrivacyContent } from "@/lib/marketing-privacy";
import { getPrivacyContent } from "@/lib/privacy-content";
import { resolveRequestHost } from "@/lib/tenant";

export async function generateMetadata(): Promise<Metadata> {
  const host = await resolveRequestHost();
  if (host.kind === "platform") {
    const content = getMarketingPrivacyContent();
    return marketingMetadata({
      title: content.title,
      description: content.intro[0],
      path: "/datenschutz",
    });
  }
  const { locale } = await getServerI18n();
  const content = getPrivacyContent(locale, await getClubBrand());
  return {
    title: content.title,
    description: content.intro[0],
  };
}

export default async function PrivacyPage() {
  const host = await resolveRequestHost();
  if (host.kind === "platform") {
    const content = getMarketingPrivacyContent();
    return (
      <MarketingShell activePath="/datenschutz">
        <main className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
          <p className="text-xs font-semibold tracking-[0.2em] text-[var(--wc-pine)] uppercase">
            {content.updatedLabel}: {content.updatedAt}
          </p>
          <h1 className="mt-3 font-[family-name:var(--font-marketing)] text-4xl font-bold tracking-tight sm:text-5xl">
            {content.title}
          </h1>
          <div className="mt-6 space-y-4 text-base leading-7 text-[color:color-mix(in_oklab,var(--wc-ink)_68%,transparent)]">
            {content.intro.map((paragraph) => (
              <p key={paragraph.slice(0, 48)}>{paragraph}</p>
            ))}
          </div>
          <div className="mt-10 space-y-10">
            {content.sections.map((section) => (
              <section key={section.heading} className="space-y-3">
                <h2 className="font-heading text-xl text-[var(--wc-ink)] sm:text-2xl">
                  {section.heading}
                </h2>
                {section.paragraphs.map((paragraph) => (
                  <p
                    key={paragraph.slice(0, 48)}
                    className="text-sm leading-7 text-[color:color-mix(in_oklab,var(--wc-ink)_68%,transparent)] sm:text-base"
                  >
                    {paragraph}
                  </p>
                ))}
              </section>
            ))}
          </div>
        </main>
      </MarketingShell>
    );
  }

  const { locale } = await getServerI18n();
  const content = getPrivacyContent(locale, await getClubBrand());

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-14 sm:px-6">
      <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">
        {content.updatedLabel}: {content.updatedAt}
      </p>
      <h1 className="mt-2 text-4xl text-primary sm:text-5xl">{content.title}</h1>

      <div className="mt-6 space-y-4 text-base leading-7 text-muted-foreground">
        {content.intro.map((paragraph) => (
          <p key={paragraph.slice(0, 48)}>{paragraph}</p>
        ))}
      </div>

      <div className="mt-10 space-y-10">
        {content.sections.map((section) => (
          <section key={section.heading} className="space-y-3">
            <h2 className="font-heading text-xl text-foreground sm:text-2xl">
              {section.heading}
            </h2>
            {section.paragraphs.map((paragraph) => (
              <p
                key={paragraph.slice(0, 48)}
                className="text-sm leading-7 text-muted-foreground sm:text-base"
              >
                {paragraph}
              </p>
            ))}
            {section.bullets && section.bullets.length > 0 ? (
              <ul className="list-disc space-y-2 pl-5 text-sm leading-7 text-muted-foreground sm:text-base">
                {section.bullets.map((item) => (
                  <li key={item.slice(0, 64)}>{item}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>
    </div>
  );
}

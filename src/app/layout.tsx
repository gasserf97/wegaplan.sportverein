import type { Metadata, Viewport } from "next";
import { Geist, League_Spartan, Montserrat } from "next/font/google";
import { getCurrentUser, getImpersonationContext } from "@/lib/auth";
import { clubImpressumUrl } from "@/lib/club-settings";
import { resolveRequestHost } from "@/lib/tenant";
import { SESSION_REFRESH_AFTER_SECONDS } from "@/lib/session-token";
import { getLocale } from "@/lib/i18n/locale";
import { localeToIntlTag } from "@/lib/i18n/intl";
import { getServerI18n } from "@/lib/i18n";
import {
  MARKETING_BRAND,
  MARKETING_DESCRIPTION,
  marketingOrigin,
} from "@/lib/marketing";
import { getLoggedInHomePath } from "@/lib/membership";
import { currentClubModules } from "@/lib/club-modules";
import { loadCourtNavFlags } from "@/lib/court-sport";
import { canAccessCourseAdmin, canBookFleetDevices } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import {
  resolveProfileGate,
} from "@/lib/profile-gate";
import { LocaleProvider } from "@/components/locale-provider";
import { GoogleAnalytics } from "@/components/marketing/google-analytics";
import { ClubEventBanner } from "@/components/club-event-banner";
import { ImpersonationBanner } from "@/components/impersonation-banner";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ThemeProvider } from "@/components/theme-provider";
import { ClientChannelCookie } from "@/components/client-channel-cookie";
import { PwaInstallPrompt } from "@/components/pwa-install-prompt";
import { SessionKeepAlive } from "@/components/session-keep-alive";
import { SupportTicketButton } from "@/components/support-ticket-button";
import { Toaster } from "@/components/ui/sonner";
import { getClubBrand } from "@/lib/club-brand";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const montserrat = Montserrat({
  variable: "--font-heading",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const leagueSpartan = League_Spartan({
  variable: "--font-marketing",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const viewport: Viewport = {
  themeColor: "#e40000",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerI18n();
  const host = await resolveRequestHost();
  if (host.kind === "platform") {
    return {
      metadataBase: new URL(marketingOrigin()),
      title: {
        default: `${MARKETING_BRAND} – Vereinssoftware für Sportvereine`,
        template: `%s · ${MARKETING_BRAND}`,
      },
      description: MARKETING_DESCRIPTION,
      applicationName: MARKETING_BRAND,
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
  const name = host.kind === "club" ? host.name : "Vereine";
  const brand = host.kind === "club" ? await getClubBrand() : null;
  const icon = brand?.logoUrl;
  return {
    title: {
      default: name,
      template: `%s · ${name}`,
    },
    description: t("home.metaDescription", { club: name }),
    applicationName: name,
    icons: icon
      ? {
          icon: [{ url: icon }],
          shortcut: [{ url: icon }],
          apple: [{ url: icon }],
        }
      : undefined,
    appleWebApp: {
      capable: true,
      title: name,
      statusBarStyle: "default",
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const host = await resolveRequestHost();
  if (host.kind === "platform") {
    const locale = await getLocale();
    return (
      <html
        lang={localeToIntlTag(locale)}
        className={`${geistSans.variable} ${montserrat.variable} ${leagueSpartan.variable} h-full antialiased`}
      >
        <body className="min-h-full bg-background text-foreground">
          <GoogleAnalytics />
          <LocaleProvider locale={locale}>{children}</LocaleProvider>
        </body>
      </html>
    );
  }
  if (host.kind === "unknown") {
    return (
      <html
        lang="de"
        className={`${geistSans.variable} ${montserrat.variable} h-full antialiased`}
      >
        <body className="grid min-h-full place-items-center bg-background p-8 text-foreground">
          <p>Dieser Host ist keinem Verein zugeordnet.</p>
        </body>
      </html>
    );
  }

  const user = await getCurrentUser();
  const profileComplete = user ? await resolveProfileGate(user.id) : true;
  const lockNavigation = Boolean(user && !profileComplete);

  const impersonation = await getImpersonationContext();
  const locale = await getLocale();
  const homeHref = lockNavigation
    ? "/konto/familie"
    : user
      ? await getLoggedInHomePath(user.id)
      : "/";
  const showAdmin =
    user !== null &&
    !lockNavigation &&
    (user.role === "ADMIN" || (await canAccessCourseAdmin(user)));
  const brand = await getClubBrand();
  const clubLogo = brand.logoUrl;
  const impressumUrl = await clubImpressumUrl();
  const courtNav = lockNavigation
    ? { showTennis: false, showVolleyball: false }
    : await loadCourtNavFlags();
  const [fleetVehicleCount, modules] = lockNavigation
    ? [0, { fleet: false, tennis: false, volleyball: false }]
    : await Promise.all([
        prisma.device.count(),
        currentClubModules(),
      ]);
  const showFleet =
    modules.fleet &&
    user !== null &&
    !lockNavigation &&
    fleetVehicleCount > 0 &&
    (await canBookFleetDevices(user));
  return (
    <html
      lang={localeToIntlTag(locale)}
      className={`${geistSans.variable} ${montserrat.variable} h-full antialiased`}
    >
      <body
        className="flex min-h-full flex-col bg-background text-foreground"
        style={{ ["--primary" as string]: brand.colorPrimary }}
      >
        <LocaleProvider locale={locale}>
          <ThemeProvider>
            <SiteHeader
              user={user}
              showAdmin={showAdmin}
              showFleet={showFleet}
              showTennis={courtNav.showTennis}
              showVolleyball={courtNav.showVolleyball}
              homeHref={homeHref}
              lockNavigation={lockNavigation}
              clubName={host.name}
              clubLogoUrl={clubLogo}
              impressumUrl={impressumUrl}
            />
            {impersonation ? (
              <ImpersonationBanner
                targetName={impersonation.targetName}
                mode={impersonation.mode}
              />
            ) : null}
            {user ? <ClubEventBanner userId={user.id} /> : null}
            <main className="flex-1">
              {children}
            </main>
            <SiteFooter
              reserveTabBar={!lockNavigation}
              clubName={host.name}
              impressumUrl={impressumUrl}
              clubLogoUrl={clubLogo}
            />
            {!lockNavigation ? (
              <MobileTabBar
                isLoggedIn={Boolean(user)}
                showTennis={courtNav.showTennis}
                showVolleyball={courtNav.showVolleyball}
              />
            ) : null}
            {!lockNavigation ? (
              <SupportTicketButton isLoggedIn={Boolean(user)} />
            ) : null}
            <ClientChannelCookie />
            <PwaInstallPrompt
              isLoggedIn={Boolean(user)}
              clubLogoUrl={clubLogo}
              clubName={host.name}
            />
            {user ? (
              <SessionKeepAlive
                refreshAfterMs={SESSION_REFRESH_AFTER_SECONDS * 1000}
              />
            ) : null}
            <Toaster />
          </ThemeProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}

import { normalizeHostHeader } from "@/lib/host";

/** Bisherige Demo-Adresse. Hängt am alten Render-Dienst und bleibt der Link in der E-Mail. */
export const LEGACY_DEMO_HOST = "asclajen-6y0m.onrender.com";

/** Demo-Verein auf dem wegaplan-Dienst. */
export const DEMO_PLATFORM_HOST = "demo.wegaclub.com";
export const DEMO_PLATFORM_ORIGIN = "https://demo.wegaclub.com";
export const DEMO_PLATFORM_SLUG = "demo";

/** Env-Schalter oder die bekannte Demo-Render-Adresse (nicht Produktion). */
export function isShowcaseMode() {
  if (process.env.SHOWCASE_MODE?.trim() === "1") return true;
  const host = (process.env.RENDER_EXTERNAL_HOSTNAME ?? "").trim().toLowerCase();
  return host === LEGACY_DEMO_HOST;
}

/** Slug des Demo-Vereins auf der alten Showcase-Instanz. */
export function demoClubSlug() {
  const raw = process.env.DEMO_CLUB_SLUG?.trim().toLowerCase() ?? "";
  if (raw && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(raw)) return raw;
  return "lajen";
}

export function requestHostName(headers: { get(name: string): string | null }) {
  return normalizeHostHeader(
    headers.get("x-forwarded-host") ??
      headers.get("x-club-host") ??
      headers.get("host") ??
      "",
  );
}

export function isDemoPlatformHost(host: string) {
  return normalizeHostHeader(host) === DEMO_PLATFORM_HOST;
}

/** Der Demo-Verein zeigt die Sektionsverwaltung nicht. Andere Vereine bleiben unverändert. */
export function hidesDemoSectionAdmin(slug: string) {
  return slug.trim().toLowerCase() === DEMO_PLATFORM_SLUG;
}

export async function requestHidesDemoSectionAdmin() {
  const { resolveRequestHost } = await import("@/lib/tenant");
  const resolved = await resolveRequestHost();
  return resolved.kind === "club" && hidesDemoSectionAdmin(resolved.slug);
}

/**
 * Die alte Demo-Adresse zeigt auf denselben Verein wie demo.wegaclub.com.
 * Der Hostname selbst kann nicht auf den wegaplan-Dienst umgezogen werden.
 */
export function legacyDemoRedirectUrl(host: string) {
  if (normalizeHostHeader(host) !== LEGACY_DEMO_HOST) return null;
  return DEMO_PLATFORM_ORIGIN;
}

export function showcaseClubSlug(host: string) {
  if (isDemoPlatformHost(host)) return DEMO_PLATFORM_SLUG;
  return demoClubSlug();
}

/** Ein-Klick-Zugänge: alte Showcase-Instanz oder der Demo-Host auf wegaplan. */
export function showsDemoLogins(host: string) {
  if (isDemoPlatformHost(host)) return true;
  return isShowcaseMode();
}

export async function requestShowsDemoLogins() {
  try {
    const { headers } = await import("next/headers");
    const headerList = await headers();
    return showsDemoLogins(requestHostName(headerList));
  } catch {
    return isShowcaseMode();
  }
}

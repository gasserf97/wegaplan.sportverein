const DEMO_RENDER_HOST = "asclajen-6y0m.onrender.com";

/** Env-Schalter oder die bekannte Demo-Render-Adresse (nicht Produktion). */
export function isShowcaseMode() {
  if (process.env.SHOWCASE_MODE?.trim() === "1") return true;
  const host = (process.env.RENDER_EXTERNAL_HOSTNAME ?? "").trim().toLowerCase();
  return host === DEMO_RENDER_HOST;
}

/** Slug des Demo-Vereins auf der Showcase-Instanz. */
export function demoClubSlug() {
  const raw = process.env.DEMO_CLUB_SLUG?.trim().toLowerCase() ?? "";
  if (raw && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(raw)) return raw;
  return "lajen";
}

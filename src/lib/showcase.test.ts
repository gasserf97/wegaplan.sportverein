import assert from "node:assert/strict";
import test from "node:test";
import {
  demoClubSlug,
  hidesDemoSectionAdmin,
  isDemoPlatformHost,
  isShowcaseMode,
  legacyDemoRedirectUrl,
  showcaseClubSlug,
  showsDemoLogins,
} from "./showcase";

test("Showcase-Modus bei SHOWCASE_MODE=1 oder Demo-Host", () => {
  const previousMode = process.env.SHOWCASE_MODE;
  const previousHost = process.env.RENDER_EXTERNAL_HOSTNAME;
  try {
    delete process.env.RENDER_EXTERNAL_HOSTNAME;
    process.env.SHOWCASE_MODE = "1";
    assert.equal(isShowcaseMode(), true);
    process.env.SHOWCASE_MODE = "0";
    assert.equal(isShowcaseMode(), false);
    delete process.env.SHOWCASE_MODE;
    assert.equal(isShowcaseMode(), false);
    process.env.RENDER_EXTERNAL_HOSTNAME = "asclajen-6y0m.onrender.com";
    assert.equal(isShowcaseMode(), true);
    process.env.RENDER_EXTERNAL_HOSTNAME = "wegaplan.onrender.com";
    assert.equal(isShowcaseMode(), false);
  } finally {
    if (previousMode === undefined) delete process.env.SHOWCASE_MODE;
    else process.env.SHOWCASE_MODE = previousMode;
    if (previousHost === undefined) delete process.env.RENDER_EXTERNAL_HOSTNAME;
    else process.env.RENDER_EXTERNAL_HOSTNAME = previousHost;
  }
});

test("demo.wegaclub.com ist der Demo-Verein, www bleibt Marketing", () => {
  const previousMode = process.env.SHOWCASE_MODE;
  const previousHost = process.env.RENDER_EXTERNAL_HOSTNAME;
  try {
    process.env.SHOWCASE_MODE = "0";
    process.env.RENDER_EXTERNAL_HOSTNAME = "wegaplan.onrender.com";
    assert.equal(isDemoPlatformHost("demo.wegaclub.com"), true);
    assert.equal(isDemoPlatformHost("www.wegaclub.com"), false);
    assert.equal(showsDemoLogins("demo.wegaclub.com"), true);
    assert.equal(showsDemoLogins("www.wegaclub.com"), false);
    assert.equal(showsDemoLogins("lajen.wegaclub.com"), false);
    assert.equal(showcaseClubSlug("demo.wegaclub.com"), "demo");
    assert.equal(legacyDemoRedirectUrl("www.wegaclub.com"), null);
    assert.equal(
      legacyDemoRedirectUrl("asclajen-6y0m.onrender.com"),
      "https://demo.wegaclub.com",
    );
  } finally {
    if (previousMode === undefined) delete process.env.SHOWCASE_MODE;
    else process.env.SHOWCASE_MODE = previousMode;
    if (previousHost === undefined) delete process.env.RENDER_EXTERNAL_HOSTNAME;
    else process.env.RENDER_EXTERNAL_HOSTNAME = previousHost;
  }
});

test("Sektionsverwaltung bleibt nur beim Demo-Verein aus", () => {
  assert.equal(hidesDemoSectionAdmin("demo"), true);
  assert.equal(hidesDemoSectionAdmin(" Demo "), true);
  assert.equal(hidesDemoSectionAdmin("lajen"), false);
  assert.equal(hidesDemoSectionAdmin(""), false);
});

test("Demo-Slug aus Env oder Standard lajen", () => {
  const previous = process.env.DEMO_CLUB_SLUG;
  try {
    delete process.env.DEMO_CLUB_SLUG;
    assert.equal(demoClubSlug(), "lajen");
    process.env.DEMO_CLUB_SLUG = "Muster Verein";
    assert.equal(demoClubSlug(), "lajen");
    process.env.DEMO_CLUB_SLUG = "demo-club";
    assert.equal(demoClubSlug(), "demo-club");
  } finally {
    if (previous === undefined) delete process.env.DEMO_CLUB_SLUG;
    else process.env.DEMO_CLUB_SLUG = previous;
  }
});

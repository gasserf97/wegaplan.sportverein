import assert from "node:assert/strict";
import test from "node:test";
import { isMarketingPath, isPlatformPublicPath, marketingSiteUrl } from "./marketing";

test("Marketing-Pfade erkennen Startseite und Unterseiten", () => {
  assert.equal(isMarketingPath("/"), true);
  assert.equal(isMarketingPath("/funktionen"), true);
  assert.equal(isMarketingPath("/preise"), true);
  assert.equal(isMarketingPath("/kontakt"), true);
  assert.equal(isMarketingPath("/impressum"), true);
  assert.equal(isMarketingPath("/datenschutz"), true);
  assert.equal(isMarketingPath("/vereine"), false);
  assert.equal(isMarketingPath("/kurse"), false);
});

test("Plattform-öffentliche Pfade inkl. OG-Bild", () => {
  assert.equal(isPlatformPublicPath("/opengraph-image"), true);
  assert.equal(isPlatformPublicPath("/icon"), true);
  assert.equal(isPlatformPublicPath("/admin"), false);
});

test("Marketing-URLs nutzen die Betreiber-Domain", () => {
  assert.match(marketingSiteUrl("/"), /^https:\/\//);
  assert.match(marketingSiteUrl("/funktionen"), /\/funktionen$/);
});

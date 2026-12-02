import assert from "node:assert/strict";
import test from "node:test";
import { clubSampleMembershipCardData } from "./club-sample-mails-shared";
import { membershipCardEmailHtml } from "./membership-card-email";

const sampleCard = clubSampleMembershipCardData({
  clubName: "Amateursportverein Gitschberg",
  year: 2026,
});

const colors = {
  start: "#e40000",
  mid: "#1B365D",
  end: "#228212",
  link: "#007c94",
};

test("Mitgliedskarte-Mail hat weißen Hintergrund statt Grau", () => {
  const html = membershipCardEmailHtml(sampleCard, "https://example.test/konto", {
    clubName: sampleCard.clubName,
    colors,
  });
  assert.match(html, /bgcolor="#ffffff"/);
  assert.match(html, /background-color:#ffffff/);
  assert.doesNotMatch(html, /#f4f4f4/);
});

test("Mitgliedskarte in der Mail hat Vereinsfarbe als Ersatz für den Verlauf", () => {
  const html = membershipCardEmailHtml(sampleCard, "https://example.test/konto", {
    clubName: sampleCard.clubName,
    logoUrl: "https://example.test/logo.png",
    colors,
  });
  assert.match(html, /bgcolor="#1B365D"/);
  assert.match(html, /background-color:#1B365D/);
  assert.match(
    html,
    /background-image:linear-gradient\(160deg, #e40000 0%, #1B365D 55%, #228212 100%\)/,
  );
  assert.doesNotMatch(html, /background:linear-gradient/);
  assert.doesNotMatch(html, /opacity:/);
  assert.match(html, /Amateursportverein Gitschberg/);
  assert.match(html, /Mitgliedskarte 2026/);
  assert.match(html, /Fabian Wegaplan/);
  assert.match(html, /bgcolor="#ffffff"/);
});

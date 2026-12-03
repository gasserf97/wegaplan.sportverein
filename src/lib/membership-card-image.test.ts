import assert from "node:assert/strict";
import test from "node:test";
import { clubSampleMembershipCardData } from "./club-sample-mails-shared";
import { membershipCardClubHeading } from "./membership-card-data";
import { composeMembershipCardEmail } from "./membership-card-email";
import {
  MEMBERSHIP_CARD_IMAGE_WIDTH,
  membershipCardSvg,
  renderMembershipCardPng,
} from "./membership-card-image";

const sampleCard = clubSampleMembershipCardData({
  clubName: "Amateursportverein Gitschberg",
  year: 2026,
});

const colors = {
  start: "#e40000",
  mid: "#1B365D",
  end: "#228212",
};

test("Kartenüberschrift nutzt den Vereinsnamen wie in der App", () => {
  assert.equal(
    membershipCardClubHeading(sampleCard, "Amateursportverein Gitschberg"),
    "Amateursportverein Gitschberg",
  );
  assert.equal(
    membershipCardClubHeading({ clubName: "Auf der Karte" }, "Sportverein"),
    "Auf der Karte",
  );
});

test("SVG der Mitgliedskarte hat Verlauf, Vereinsname und App-Maße", () => {
  const { svg, height } = membershipCardSvg(sampleCard, {
    clubName: "Amateursportverein Gitschberg",
    colors,
  });
  assert.equal(height > 180, true);
  assert.match(svg, /linearGradient/);
  assert.match(svg, /#e40000/);
  assert.match(svg, /#1B365D/);
  assert.match(svg, /#228212/);
  assert.match(svg, /AMATEURSPORTVEREIN GITSCHBERG/);
  assert.match(svg, /Mitgliedskarte 2026/);
  assert.match(svg, /Fabian Wegaplan/);
  assert.match(svg, /Montserrat/);
  assert.match(svg, new RegExp(`width="${MEMBERSHIP_CARD_IMAGE_WIDTH}"`));
});

test("PNG der Mitgliedskarte ist ein Bild in App-Größe", async () => {
  const image = await renderMembershipCardPng(sampleCard, {
    clubName: "Amateursportverein Gitschberg",
    colors,
  });
  assert.equal(image.png[0], 0x89);
  assert.equal(image.png[1], 0x50);
  assert.equal(image.png[2], 0x4e);
  assert.equal(image.png[3], 0x47);
  assert.equal(image.displayWidth, MEMBERSHIP_CARD_IMAGE_WIDTH);
  assert.equal(image.width, MEMBERSHIP_CARD_IMAGE_WIDTH * 2);
  assert.equal(image.height, image.displayHeight * 2);
  assert.equal(image.png.length > 2000, true);
});

test("Mail hängt die Karte als Inline-Bild an", async () => {
  const composed = await composeMembershipCardEmail(
    sampleCard,
    "https://example.test/konto",
    {
      clubName: "Amateursportverein Gitschberg",
      colors: { ...colors, link: "#007c94" },
    },
  );
  assert.match(composed.html, /cid:membership-card-0/);
  assert.doesNotMatch(composed.html, /background-image:linear-gradient/);
  assert.equal(composed.attachments.length, 1);
  assert.equal(composed.attachments[0]?.cid, "membership-card-0");
  assert.equal(composed.attachments[0]?.contentType, "image/png");
  assert.equal(composed.attachments[0]?.content[0], 0x89);
});

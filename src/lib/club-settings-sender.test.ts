import assert from "node:assert/strict";
import test from "node:test";
import { hasExplicitSenderName, senderDisplayName } from "@/lib/club-settings";

test("gesetzter Absender-Name geht vor Briefname und Vereinsname", () => {
  assert.equal(
    senderDisplayName({
      mailSenderName: " ASC Gitschberg ",
      letterName: "Brief",
      clubName: "Verein",
    }),
    "ASC Gitschberg",
  );
  assert.equal(hasExplicitSenderName(" ASC Gitschberg "), true);
});

test("ohne Absender-Name gilt der Briefname, sonst der Vereinsname", () => {
  assert.equal(
    senderDisplayName({
      mailSenderName: "  ",
      letterName: "Brief",
      clubName: "Verein",
    }),
    "Brief",
  );
  assert.equal(
    senderDisplayName({ mailSenderName: "", letterName: "", clubName: "Verein" }),
    "Verein",
  );
  assert.equal(hasExplicitSenderName("  "), false);
});

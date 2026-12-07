import assert from "node:assert/strict";
import test from "node:test";
import { classify, isBlockingFix } from "./security-audit.mjs";

test("ein Fix im Bereich blockiert hohe und kritische Lücken", () => {
  assert.equal(isBlockingFix(true), true);
  assert.equal(isBlockingFix({ name: "next", version: "16.5.0", isSemVerMajor: false }), true);
  const { blocking, noted } = classify({
    next: {
      severity: "critical",
      fixAvailable: { name: "next", version: "16.5.0", isSemVerMajor: false },
      via: [{ title: "Next.js RCE" }],
    },
    zod: { severity: "high", fixAvailable: true, via: [{ title: "Zod Speicher" }] },
  });
  assert.deepEqual(
    blocking.map((item) => item.name),
    ["next", "zod"],
  );
  assert.equal(noted.length, 0);
  assert.equal(blocking[0].fix, "Fix next@16.5.0");
  assert.deepEqual(blocking[0].titles, ["Next.js RCE"]);
});

test("Major-Downgrade, fehlender Fix und mittlere Lücken brechen nicht ab", () => {
  assert.equal(isBlockingFix(false), false);
  assert.equal(isBlockingFix({ name: "prisma", version: "6.12.0", isSemVerMajor: true }), false);
  const { blocking, noted } = classify({
    prisma: {
      severity: "high",
      fixAvailable: { name: "prisma", version: "6.12.0", isSemVerMajor: true },
      via: ["effect"],
    },
    archiver: { severity: "moderate", fixAvailable: true, via: [] },
    stuck: { severity: "critical", fixAvailable: false, via: [] },
  });
  assert.equal(blocking.length, 0);
  assert.deepEqual(
    noted.map((item) => item.name),
    ["stuck", "prisma", "archiver"],
  );
  assert.equal(noted[1].fix, "nur per Major/Downgrade (prisma@6.12.0)");
});

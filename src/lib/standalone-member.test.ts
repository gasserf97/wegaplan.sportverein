import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { isFamilyEmailPlaceholder } from "@/lib/profile";
import { standaloneMemberAccess } from "@/lib/standalone-member";

test("ohne Zugang bleibt die Person eigenständig und ohne Login", () => {
  const result = standaloneMemberAccess({
    noPlatformAccess: true,
    email: "",
    username: "nl-abc",
  });
  assert.equal("error" in result, false);
  if ("error" in result) return;
  assert.equal(result.canLogin, false);
  assert.equal(result.managedById, null);
  assert.equal(isFamilyEmailPlaceholder(result.email), true);
});

test("ohne Zugang bleibt eine echte E-Mail erhalten", () => {
  const result = standaloneMemberAccess({
    noPlatformAccess: true,
    email: "Ada@Verein.test",
    username: "nl-abc",
  });
  assert.equal("error" in result, false);
  if ("error" in result) return;
  assert.equal(result.canLogin, false);
  assert.equal(result.email, "ada@verein.test");
  assert.equal(result.managedById, null);
});

test("mit Zugang ist die E-Mail Pflicht", () => {
  const result = standaloneMemberAccess({
    noPlatformAccess: false,
    email: "  ",
    username: "ada",
  });
  assert.deepEqual(result, {
    error: "Für den Plattformzugang bitte eine E-Mail-Adresse angeben.",
  });
});

test("ein eigenständiges Mitglied ohne Zugang lässt sich speichern", async () => {
  const club = await prisma.club.findFirst({
    where: { slug: "lajen" },
    select: { id: true },
  });
  assert.ok(club);
  const username = `nl-${randomBytes(6).toString("hex")}`;
  const access = standaloneMemberAccess({
    noPlatformAccess: true,
    email: "",
    username,
  });
  assert.equal("error" in access, false);
  if ("error" in access || !club) return;
  const created = await prisma.user.create({
    data: {
      clubId: club.id,
      username,
      name: "Ohne Zugang Test",
      email: access.email,
      phone: "",
      taxId: `PEND${randomBytes(6).toString("hex")}`.slice(0, 16).toUpperCase(),
      birthDate: new Date("1991-04-02T00:00:00.000Z"),
      passwordHash: await hash("test-only", 10),
      canLogin: access.canLogin,
      managedById: access.managedById,
      street: "Testweg 1",
      postalCode: "39040",
      city: "Lajen",
    },
  });
  try {
    const stored = await prisma.user.findUnique({
      where: { id: created.id },
      select: { canLogin: true, managedById: true, email: true },
    });
    assert.equal(stored?.canLogin, false);
    assert.equal(stored?.managedById, null);
    assert.equal(isFamilyEmailPlaceholder(stored?.email), true);
  } finally {
    await prisma.user.delete({ where: { id: created.id } });
    await prisma.$disconnect();
  }
});

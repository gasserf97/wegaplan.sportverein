import assert from "node:assert/strict";
import test from "node:test";
import { genderField, parseGender } from "./gender";
import { isProfileComplete } from "./profile";

test("erkennt deutsche, italienische und Kürzel für das Geschlecht", () => {
  assert.equal(parseGender("Weiblich"), "FEMALE");
  assert.equal(parseGender("männlich"), "MALE");
  assert.equal(parseGender("divers"), "DIVERSE");
  assert.equal(parseGender("F"), "FEMALE");
  assert.equal(parseGender("maschio"), "MALE");
  assert.equal(parseGender("FEMALE"), "FEMALE");
  assert.equal(parseGender(""), null);
  assert.equal(parseGender("unbekannt"), null);
});

const completeProfile = {
  name: "Anna Berger",
  phone: "+393331110001",
  taxId: "BRGNNA80A41H501U",
  street: "Musterstraße 1",
  postalCode: "39100",
  city: "Musterstadt",
  birthDate: new Date("1980-01-01T00:00:00.000Z"),
  email: "anna.berger@example.com",
  canLogin: true,
  gender: "FEMALE" as const,
};

test("das Formularfeld verlangt weiblich, männlich oder divers", () => {
  const empty = genderField.safeParse("");
  assert.equal(empty.success, false);
  if (!empty.success) {
    assert.match(empty.error.issues[0]?.message ?? "", /Geschlecht/);
  }
  assert.equal(genderField.safeParse("FEMALE").success, true);
  assert.equal(genderField.safeParse("MALE").success, true);
  assert.equal(genderField.safeParse("DIVERSE").success, true);
  assert.equal(genderField.safeParse("weiblich").success, false);
});

test("Stammdaten sind ohne Geschlecht unvollständig", () => {
  assert.equal(isProfileComplete(completeProfile), true);
  assert.equal(isProfileComplete({ ...completeProfile, gender: null }), false);
  assert.equal(isProfileComplete({ ...completeProfile, gender: "" }), false);
});

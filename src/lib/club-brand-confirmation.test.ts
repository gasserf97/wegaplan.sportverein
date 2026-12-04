import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_PAYMENT_CONFIRMATION_TITLE,
  paymentConfirmationAppliesTo,
  paymentConfirmationCopyFor,
  type ClubBrand,
} from "@/lib/club-brand-shared";

function brand(partial: Partial<ClubBrand> = {}): ClubBrand {
  return {
    name: "Demo",
    namePrimary: "Demo",
    nameSecondary: "",
    president: "",
    street: "",
    postalCode: "",
    city: "",
    province: "",
    taxId: "",
    vatId: "",
    legalForm: "",
    tennisClubName: "Demo",
    paymentConfirmationTitle: "Quittung Verein",
    paymentConfirmationTaxNotice: "Steuerhinweis A",
    paymentConfirmationLegalNotes: "Fußnote 1\nFußnote 2",
    paymentConfirmationAppliesToAll: true,
    paymentConfirmationCourseIds: [],
    paymentConfirmationPlanIds: [],
    colorPrimary: "#e40000",
    colorCardStart: "#e40000",
    colorCardMid: "#003366",
    colorCardEnd: "#008000",
    logoUrl: null,
    stampUrl: null,
    ...partial,
  };
}

test("Standard gilt für alle Kurse und Abos", () => {
  const value = brand();
  assert.equal(paymentConfirmationAppliesTo(value, { courseId: "c1" }), true);
  assert.equal(paymentConfirmationAppliesTo(value, { planId: "p1" }), true);
});

test("Auswahl gilt nur für markierte Kurse und Abos", () => {
  const value = brand({
    paymentConfirmationAppliesToAll: false,
    paymentConfirmationCourseIds: ["c1"],
    paymentConfirmationPlanIds: ["p2"],
  });
  assert.equal(paymentConfirmationAppliesTo(value, { courseId: "c1" }), true);
  assert.equal(paymentConfirmationAppliesTo(value, { courseId: "c9" }), false);
  assert.equal(paymentConfirmationAppliesTo(value, { planId: "p2" }), true);
  assert.equal(paymentConfirmationAppliesTo(value, { planId: "p9" }), false);
});

test("außerhalb der Auswahl entfallen Steuerhinweis und Fußnoten", () => {
  const value = brand({
    paymentConfirmationAppliesToAll: false,
    paymentConfirmationPlanIds: ["p1"],
  });
  const copy = paymentConfirmationCopyFor(value, { planId: "other" });
  assert.equal(copy.title, DEFAULT_PAYMENT_CONFIRMATION_TITLE);
  assert.equal(copy.taxNotice, "");
  assert.deepEqual(copy.legalNotes, []);
});

test("innerhalb der Auswahl bleiben die Vereinestexte", () => {
  const value = brand({
    paymentConfirmationAppliesToAll: false,
    paymentConfirmationPlanIds: ["p1"],
  });
  const copy = paymentConfirmationCopyFor(value, { planId: "p1" });
  assert.equal(copy.title, "Quittung Verein");
  assert.equal(copy.taxNotice, "Steuerhinweis A");
  assert.deepEqual(copy.legalNotes, ["Fußnote 1", "Fußnote 2"]);
});

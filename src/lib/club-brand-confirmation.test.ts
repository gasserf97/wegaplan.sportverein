import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_PAYMENT_CONFIRMATION_LEGAL_NOTES,
  DEFAULT_PAYMENT_CONFIRMATION_SCOPE,
  DEFAULT_PAYMENT_CONFIRMATION_TITLE,
  paymentConfirmationCopyFor,
  paymentConfirmationScopeApplies,
  type ClubBrand,
  type PaymentConfirmationScope,
} from "@/lib/club-brand-shared";

function scope(
  partial: Partial<PaymentConfirmationScope> = {},
): PaymentConfirmationScope {
  return { ...DEFAULT_PAYMENT_CONFIRMATION_SCOPE, ...partial };
}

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
    paymentConfirmationTitleScope: scope(),
    paymentConfirmationTaxNoticeScope: scope(),
    paymentConfirmationLegalNotesScope: scope(),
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
  assert.equal(
    paymentConfirmationScopeApplies(scope(), { courseId: "c1" }),
    true,
  );
  assert.equal(
    paymentConfirmationScopeApplies(scope(), { planId: "p1" }),
    true,
  );
});

test("Auswahl gilt nur für markierte Kurse und Abos", () => {
  const selected = scope({
    appliesToAll: false,
    courseIds: ["c1"],
    planIds: ["p2"],
  });
  assert.equal(
    paymentConfirmationScopeApplies(selected, { courseId: "c1" }),
    true,
  );
  assert.equal(
    paymentConfirmationScopeApplies(selected, { courseId: "c9" }),
    false,
  );
  assert.equal(
    paymentConfirmationScopeApplies(selected, { planId: "p2" }),
    true,
  );
  assert.equal(
    paymentConfirmationScopeApplies(selected, { planId: "p9" }),
    false,
  );
});

test("Steuerhinweis kann allein ausgegrenzt werden", () => {
  const value = brand({
    paymentConfirmationTaxNoticeScope: scope({
      appliesToAll: false,
      planIds: ["p1"],
    }),
  });
  const excluded = paymentConfirmationCopyFor(value, { planId: "other" });
  assert.equal(excluded.title, "Quittung Verein");
  assert.equal(excluded.taxNotice, "");
  assert.deepEqual(excluded.legalNotes, ["Fußnote 1", "Fußnote 2"]);

  const included = paymentConfirmationCopyFor(value, { planId: "p1" });
  assert.equal(included.taxNotice, "Steuerhinweis A");
});

test("Fußnoten können allein ausgegrenzt werden", () => {
  const value = brand({
    paymentConfirmationLegalNotesScope: scope({
      appliesToAll: false,
      courseIds: ["c1"],
    }),
  });
  const excluded = paymentConfirmationCopyFor(value, { courseId: "other" });
  assert.equal(excluded.title, "Quittung Verein");
  assert.equal(excluded.taxNotice, "Steuerhinweis A");
  assert.deepEqual(excluded.legalNotes, []);

  const included = paymentConfirmationCopyFor(value, { courseId: "c1" });
  assert.deepEqual(included.legalNotes, ["Fußnote 1", "Fußnote 2"]);
});

test("außerhalb aller Auswahl bleibt Standardüberschrift ohne Texte", () => {
  const none = scope({ appliesToAll: false });
  const value = brand({
    paymentConfirmationTitleScope: none,
    paymentConfirmationTaxNoticeScope: none,
    paymentConfirmationLegalNotesScope: none,
  });
  const copy = paymentConfirmationCopyFor(value, { planId: "p1" });
  assert.equal(copy.title, DEFAULT_PAYMENT_CONFIRMATION_TITLE);
  assert.equal(copy.taxNotice, "");
  assert.deepEqual(copy.legalNotes, []);
});

test("leere Fußnoten nutzen weiterhin den Standard, wenn geltung da ist", () => {
  const value = brand({
    paymentConfirmationLegalNotes: "",
  });
  const copy = paymentConfirmationCopyFor(value, { planId: "p1" });
  assert.deepEqual(copy.legalNotes, [
    ...DEFAULT_PAYMENT_CONFIRMATION_LEGAL_NOTES,
  ]);
});

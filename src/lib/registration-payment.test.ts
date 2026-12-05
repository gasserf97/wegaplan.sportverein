import assert from "node:assert/strict";
import test from "node:test";
import { registrationPaymentLabel } from "@/lib/registration-payment";

const t = (key: string) => {
  if (key === "accounting.channelFreeAssign") return "Kostenlos zuweisen";
  if (key === "accounting.channelCard") return "Kreditkarte";
  if (key === "accounting.channelCredit") return "Guthaben";
  if (key === "accounting.channelFree") return "Kostenlos";
  if (key === "admin.paymentTransferConfirmed") return "Überweisung bestätigt";
  if (key === "admin.paymentTransferUnconfirmed") {
    return "Überweisung noch nicht bestätigt";
  }
  return key;
};

test("kostenlose Admin-Zuweisung als Zahlungsart", () => {
  const label = registrationPaymentLabel(
    {
      paymentMethod: "FREE_ASSIGN",
      creditAppliedCents: 0,
      paidCents: 0,
      listPriceCents: 5000,
      bankTransferApprovedAt: null,
      stripeSessionId: null,
      settled: true,
    },
    t,
  );
  assert.equal(label, "Kostenlos zuweisen");
});

test("wirklich kostenloser Kurs bleibt Kostenlos", () => {
  const label = registrationPaymentLabel(
    {
      paymentMethod: null,
      creditAppliedCents: 0,
      paidCents: 0,
      listPriceCents: 0,
      bankTransferApprovedAt: null,
      stripeSessionId: null,
      settled: true,
    },
    t,
  );
  assert.equal(label, "Kostenlos");
});

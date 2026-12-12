import assert from "node:assert/strict";
import test from "node:test";
import { shouldShowCreditAccounts } from "@/lib/accounting-shared";

const tennis = { id: "t", name: "Tennis", creditAllowed: true };
const fleet = { id: "f", name: "Fuhrpark", creditAllowed: false };

test("einzelne Sektion mit Guthaben → anzeigen", () => {
  assert.equal(
    shouldShowCreditAccounts({ selectedSection: tennis, sections: [tennis, fleet] }),
    true,
  );
});

test("einzelne Sektion ohne Guthaben → ausblenden", () => {
  assert.equal(
    shouldShowCreditAccounts({ selectedSection: fleet, sections: [tennis, fleet] }),
    false,
  );
});

test("Gesamtansicht: mind. eine Sektion mit Guthaben → anzeigen", () => {
  assert.equal(
    shouldShowCreditAccounts({ selectedSection: null, sections: [tennis, fleet] }),
    true,
  );
});

test("Gesamtansicht: keine Sektion mit Guthaben → ausblenden", () => {
  assert.equal(
    shouldShowCreditAccounts({ selectedSection: null, sections: [fleet] }),
    false,
  );
});

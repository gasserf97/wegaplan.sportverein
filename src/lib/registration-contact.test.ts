import assert from "node:assert/strict";
import test from "node:test";
import { registrationContactPhone } from "@/lib/registration-contact";

function yearsAgo(years: number) {
  const date = new Date();
  date.setFullYear(date.getFullYear() - years);
  return date;
}

test("Erwachsener: eigene Telefonnummer", () => {
  assert.equal(
    registrationContactPhone({
      birthDate: yearsAgo(30),
      phone: "0471 111",
      purchasedByPhone: "0471 999",
    }),
    "0471 111",
  );
});

test("Kind: Telefon der buchenden Person", () => {
  assert.equal(
    registrationContactPhone({
      birthDate: yearsAgo(10),
      phone: "0471 111",
      purchasedByPhone: "0471 999",
    }),
    "0471 999",
  );
});

test("Kind ohne Bucher-Telefon: eigene Nummer als Fallback", () => {
  assert.equal(
    registrationContactPhone({
      birthDate: yearsAgo(12),
      phone: "0471 111",
      purchasedByPhone: null,
    }),
    "0471 111",
  );
});

test("leer → null", () => {
  assert.equal(
    registrationContactPhone({
      birthDate: yearsAgo(40),
      phone: "  ",
      purchasedByPhone: null,
    }),
    null,
  );
});

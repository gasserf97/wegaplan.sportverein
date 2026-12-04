import assert from "node:assert/strict";
import test from "node:test";
import {
  MEMBER_IMPORT_HEADERS,
  memberImportTemplateBuffer,
  prepareRows,
} from "./member-import-parse";
import { readMemberSheet } from "./xlsx-read";

test("Vorlage hat Musterstadt statt eines Vereinsnamens", () => {
  const sheet = readMemberSheet(memberImportTemplateBuffer());
  assert.deepEqual(sheet.rows[0], [...MEMBER_IMPORT_HEADERS]);
  assert.equal(sheet.rows[1]?.[9], "Musterstadt");
  assert.equal(sheet.rows[1]?.[2], "Anna");
  assert.equal(sheet.rows[2]?.[2], "Mia");
});

test("liest Familienzeilen und überspringt ungültige Steuernummern", () => {
  const { rows, notices } = prepareRows([
    [...MEMBER_IMPORT_HEADERS],
    [
      "1",
      "Ja",
      "Anna",
      "Berger",
      "anna.berger@example.com",
      "+393331110001",
      "BRGNNA80A41H501U",
      "Musterstraße 1",
      "39100",
      "Musterstadt",
      "01.01.1980",
      "Weiblich",
      "Ja",
    ],
    [
      "1",
      "Nein",
      "Mia",
      "Berger",
      "",
      "",
      "ungueltig",
      "",
      "",
      "",
      "2015-01-01",
      "Nein",
    ],
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.firstName, "Anna");
  assert.equal(rows[0]?.accountHolder, true);
  assert.equal(rows[0]?.gender, "FEMALE");
  assert.equal(rows[0]?.familyKey, "1");
  assert.equal(notices.length, 1);
  assert.match(notices[0]!.message, /Steuernummer/);
});

test("verlangt ein Geschlecht, sobald die Spalte in der Vorlage steht", () => {
  const { rows, notices } = prepareRows([
    [...MEMBER_IMPORT_HEADERS],
    [
      "1",
      "Ja",
      "Anna",
      "Berger",
      "anna.berger@example.com",
      "+393331110001",
      "BRGNNA80A41H501U",
      "Musterstraße 1",
      "39100",
      "Musterstadt",
      "1980-01-01",
      "",
      "Ja",
    ],
    [
      "2",
      "Ja",
      "Max",
      "Berger",
      "max.berger@example.com",
      "+393331110002",
      "BRGMAX80A01H501U",
      "Musterstraße 2",
      "39100",
      "Musterstadt",
      "1980-01-02",
      "männlich",
      "Ja",
    ],
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.gender, "MALE");
  assert.equal(notices.length, 1);
  assert.match(notices[0]!.message, /Geschlecht/);
});

test("lehnt Tabellen ohne Namens- oder E-Mail-Spalte ab", () => {
  assert.throws(
    () => prepareRows([["Familiennummer"], ["1"]]),
    /Vorlage/,
  );
});

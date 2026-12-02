import assert from "node:assert/strict";
import test from "node:test";
import { buildXlsx } from "./xlsx-workbook";
import { readMemberSheet, readXlsxGrids } from "./xlsx-read";

test("liest das Mitglieder-Blatt aus einer selbst erzeugten Excel-Datei", () => {
  const buffer = buildXlsx([
    {
      name: "Mitglieder",
      headers: ["Vorname", "Nachname", "Ort"],
      rows: [["Anna", "Berger", "Musterstadt"]],
    },
  ]);
  const sheet = readMemberSheet(buffer);
  assert.equal(sheet.sheetName, "Mitglieder");
  assert.deepEqual(sheet.rows[0], ["Vorname", "Nachname", "Ort"]);
  assert.deepEqual(sheet.rows[1], ["Anna", "Berger", "Musterstadt"]);
});

test("nimmt das erste Blatt, wenn kein Mitglieder-Blatt existiert", () => {
  const buffer = buildXlsx([
    {
      name: "Personen",
      headers: ["Name"],
      rows: [["Mia"]],
    },
  ]);
  const grids = readXlsxGrids(buffer);
  assert.equal(grids[0]?.sheetName, "Personen");
  assert.deepEqual(readMemberSheet(buffer).rows[1], ["Mia"]);
});

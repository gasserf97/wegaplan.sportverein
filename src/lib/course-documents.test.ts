import assert from "node:assert/strict";
import test from "node:test";
import { courseDocumentRequirements } from "./course-documents";

const base = {
  requiresDocuments: true,
  requiresMedicalCertificate: false,
  requiresPassportPhoto: false,
  requiresIdFront: false,
  requiresIdBack: false,
  requiresHealthCard: false,
};

test("bestehende Dokumente bleiben Pflicht, das Attest optional", () => {
  const requirements = courseDocumentRequirements({
    ...base,
    requiresPassportPhoto: true,
    requiresMedicalCertificate: true,
  });
  assert.deepEqual(requirements, [
    { kind: "PASSPORT_PHOTO", mandatory: true },
    { kind: "MEDICAL_CERTIFICATE", mandatory: false },
  ]);
});

test("jedes Dokument kann Pflicht oder optional sein", () => {
  const requirements = courseDocumentRequirements({
    ...base,
    requiresPassportPhoto: true,
    passportPhotoOptional: true,
    requiresIdFront: true,
    idFrontOptional: false,
    requiresMedicalCertificate: true,
    medicalCertificateOptional: false,
  });
  assert.deepEqual(requirements, [
    { kind: "PASSPORT_PHOTO", mandatory: false },
    { kind: "ID_FRONT", mandatory: true },
    { kind: "MEDICAL_CERTIFICATE", mandatory: true },
  ]);
});

test("ohne Dokumenten-Schalter gibt es keine Anforderungen", () => {
  assert.deepEqual(
    courseDocumentRequirements({
      ...base,
      requiresDocuments: false,
      requiresPassportPhoto: true,
    }),
    [],
  );
});

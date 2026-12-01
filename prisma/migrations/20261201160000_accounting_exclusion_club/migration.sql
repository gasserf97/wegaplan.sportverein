-- AccountingExclusion: Vereinsbezug für Mandantentrennung
ALTER TABLE "AccountingExclusion" ADD COLUMN "clubId" TEXT;

-- Kursanmeldungen
UPDATE "AccountingExclusion" AS e
SET "clubId" = c."clubId"
FROM "Enrollment" AS en
JOIN "Course" AS c ON c."id" = en."courseId"
WHERE e."paymentKey" = 'course-' || en."id"
  AND e."clubId" IS NULL;

-- Abos
UPDATE "AccountingExclusion" AS e
SET "clubId" = p."clubId"
FROM "Subscription" AS s
JOIN "SubscriptionPlan" AS p ON p."id" = s."planId"
WHERE e."paymentKey" = 'plan-' || s."id"
  AND e."clubId" IS NULL;

-- Abo-Zahlungen
UPDATE "AccountingExclusion" AS e
SET "clubId" = p."clubId"
FROM "SubscriptionPayment" AS sp
JOIN "Subscription" AS s ON s."id" = sp."subscriptionId"
JOIN "SubscriptionPlan" AS p ON p."id" = s."planId"
WHERE e."paymentKey" = 'plan-pay-' || sp."id"
  AND e."clubId" IS NULL;

-- Plätze
UPDATE "AccountingExclusion" AS e
SET "clubId" = c."clubId"
FROM "CourtReservation" AS r
JOIN "Court" AS c ON c."id" = r."courtId"
WHERE e."paymentKey" = 'court-' || r."id"
  AND e."clubId" IS NULL;

-- Fahrzeuge
UPDATE "AccountingExclusion" AS e
SET "clubId" = d."clubId"
FROM "DeviceReservation" AS r
JOIN "Device" AS d ON d."id" = r."deviceId"
WHERE e."paymentKey" = 'device-' || r."id"
  AND e."clubId" IS NULL;

-- Fallback: Club des Admins, der ausgeblendet hat
UPDATE "AccountingExclusion" AS e
SET "clubId" = u."clubId"
FROM "User" AS u
WHERE e."excludedById" = u."id"
  AND e."clubId" IS NULL;

DELETE FROM "AccountingExclusion" WHERE "clubId" IS NULL;

ALTER TABLE "AccountingExclusion" ALTER COLUMN "clubId" SET NOT NULL;

ALTER TABLE "AccountingExclusion"
  ADD CONSTRAINT "AccountingExclusion_clubId_fkey"
  FOREIGN KEY ("clubId") REFERENCES "Club"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "AccountingExclusion_clubId_idx" ON "AccountingExclusion"("clubId");

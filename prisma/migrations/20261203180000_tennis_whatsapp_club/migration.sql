-- Tennis-WhatsApp-Antworten einem Verein zuordnen
ALTER TABLE "TennisWhatsAppResponse" ADD COLUMN "clubId" TEXT;

UPDATE "TennisWhatsAppResponse" AS response
SET "clubId" = "user"."clubId"
FROM "User" AS "user"
WHERE response."userId" = "user"."id"
  AND response."clubId" IS NULL;

ALTER TABLE "TennisWhatsAppResponse"
  ADD CONSTRAINT "TennisWhatsAppResponse_clubId_fkey"
  FOREIGN KEY ("clubId") REFERENCES "Club"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "TennisWhatsAppResponse_clubId_idx" ON "TennisWhatsAppResponse"("clubId");

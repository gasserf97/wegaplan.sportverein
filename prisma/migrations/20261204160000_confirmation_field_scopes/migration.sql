-- AlterTable: getrennte Geltung für Überschrift, Steuerhinweis und Fußnoten
ALTER TABLE "ClubSettings" ADD COLUMN "paymentConfirmationTitleAppliesToAll" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "ClubSettings" ADD COLUMN "paymentConfirmationTitleCourseIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "ClubSettings" ADD COLUMN "paymentConfirmationTitlePlanIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "ClubSettings" ADD COLUMN "paymentConfirmationTaxNoticeAppliesToAll" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "ClubSettings" ADD COLUMN "paymentConfirmationTaxNoticeCourseIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "ClubSettings" ADD COLUMN "paymentConfirmationTaxNoticePlanIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "ClubSettings" ADD COLUMN "paymentConfirmationLegalNotesAppliesToAll" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "ClubSettings" ADD COLUMN "paymentConfirmationLegalNotesCourseIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "ClubSettings" ADD COLUMN "paymentConfirmationLegalNotesPlanIds" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Bestehende gemeinsame Auswahl auf alle drei Felder übernehmen
UPDATE "ClubSettings"
SET
  "paymentConfirmationTitleAppliesToAll" = "paymentConfirmationAppliesToAll",
  "paymentConfirmationTitleCourseIds" = "paymentConfirmationCourseIds",
  "paymentConfirmationTitlePlanIds" = "paymentConfirmationPlanIds",
  "paymentConfirmationTaxNoticeAppliesToAll" = "paymentConfirmationAppliesToAll",
  "paymentConfirmationTaxNoticeCourseIds" = "paymentConfirmationCourseIds",
  "paymentConfirmationTaxNoticePlanIds" = "paymentConfirmationPlanIds",
  "paymentConfirmationLegalNotesAppliesToAll" = "paymentConfirmationAppliesToAll",
  "paymentConfirmationLegalNotesCourseIds" = "paymentConfirmationCourseIds",
  "paymentConfirmationLegalNotesPlanIds" = "paymentConfirmationPlanIds";

ALTER TABLE "ClubSettings" DROP COLUMN "paymentConfirmationAppliesToAll";
ALTER TABLE "ClubSettings" DROP COLUMN "paymentConfirmationCourseIds";
ALTER TABLE "ClubSettings" DROP COLUMN "paymentConfirmationPlanIds";

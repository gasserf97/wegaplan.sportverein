-- AlterTable
ALTER TABLE "ClubSettings" ADD COLUMN "paymentConfirmationTitle" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ClubSettings" ADD COLUMN "paymentConfirmationTaxNotice" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ClubSettings" ADD COLUMN "paymentConfirmationLegalNotes" TEXT NOT NULL DEFAULT '';

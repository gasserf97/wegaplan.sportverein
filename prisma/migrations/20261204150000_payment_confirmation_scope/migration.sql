-- AlterTable
ALTER TABLE "ClubSettings" ADD COLUMN "paymentConfirmationAppliesToAll" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "ClubSettings" ADD COLUMN "paymentConfirmationCourseIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "ClubSettings" ADD COLUMN "paymentConfirmationPlanIds" TEXT[] DEFAULT ARRAY[]::TEXT[];

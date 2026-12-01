-- CreateEnum
CREATE TYPE "CourtSport" AS ENUM ('TENNIS', 'VOLLEYBALL');

-- AlterTable
ALTER TABLE "Court" ADD COLUMN "sport" "CourtSport" NOT NULL DEFAULT 'TENNIS';

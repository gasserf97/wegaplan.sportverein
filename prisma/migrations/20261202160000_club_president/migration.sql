-- Vereinsweite Angaben. Der Name des Präsidenten steht auf der Einzahlungsbestätigung.
CREATE TABLE "ClubProfile" (
    "id" TEXT NOT NULL,
    "presidentName" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClubProfile_pkey" PRIMARY KEY ("id")
);

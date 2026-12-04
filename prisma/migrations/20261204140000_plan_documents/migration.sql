-- AlterTable
ALTER TABLE "SubscriptionPlan" ADD COLUMN "requiresMedicalCertificate" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SubscriptionPlan" ADD COLUMN "requiresDocuments" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SubscriptionPlan" ADD COLUMN "requiresPassportPhoto" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SubscriptionPlan" ADD COLUMN "requiresIdFront" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SubscriptionPlan" ADD COLUMN "requiresIdBack" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SubscriptionPlan" ADD COLUMN "requiresHealthCard" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SubscriptionPlan" ADD COLUMN "passportPhotoOptional" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SubscriptionPlan" ADD COLUMN "idFrontOptional" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SubscriptionPlan" ADD COLUMN "idBackOptional" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SubscriptionPlan" ADD COLUMN "healthCardOptional" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SubscriptionPlan" ADD COLUMN "medicalCertificateOptional" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "SubscriptionDocument" (
    "id" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "kind" "EnrollmentDocumentKind" NOT NULL DEFAULT 'MEDICAL_CERTIFICATE',
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "storageKey" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "uploadedById" TEXT NOT NULL,

    CONSTRAINT "SubscriptionDocument_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionDocument_storageKey_key" ON "SubscriptionDocument"("storageKey");

-- CreateIndex
CREATE INDEX "SubscriptionDocument_uploadedById_idx" ON "SubscriptionDocument"("uploadedById");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionDocument_subscriptionId_kind_key" ON "SubscriptionDocument"("subscriptionId", "kind");

-- AddForeignKey
ALTER TABLE "SubscriptionDocument" ADD CONSTRAINT "SubscriptionDocument_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "Subscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;

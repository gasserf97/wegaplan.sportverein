-- Einmal-Token für Superadmin → Vereins-Admin („Als Admin öffnen“)
CREATE TABLE "PlatformEnterToken" (
    "jti" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "platformAdminId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlatformEnterToken_pkey" PRIMARY KEY ("jti")
);

CREATE INDEX "PlatformEnterToken_expiresAt_idx" ON "PlatformEnterToken"("expiresAt");

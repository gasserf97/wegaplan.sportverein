-- Admin hakt Mitglieder auf der Anmeldeseite einer Zusatzmitgliedschaft ab.
ALTER TABLE "Subscription" ADD COLUMN "checkedOffAt" TIMESTAMP(3),
ADD COLUMN "checkedOffById" TEXT,
ADD COLUMN "checkedOffPeriodEnd" TIMESTAMP(3);

ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_checkedOffById_fkey" FOREIGN KEY ("checkedOffById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Subscription_checkedOffById_idx" ON "Subscription"("checkedOffById");

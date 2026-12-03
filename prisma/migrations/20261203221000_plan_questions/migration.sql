CREATE TABLE "PlanQuestion" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PlanQuestion_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PlanQuestionOption" (
    "id" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PlanQuestionOption_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PlanQuestionAnswer" (
    "id" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "optionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlanQuestionAnswer_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PlanQuestion_planId_idx" ON "PlanQuestion"("planId");
CREATE INDEX "PlanQuestionOption_questionId_idx" ON "PlanQuestionOption"("questionId");
CREATE UNIQUE INDEX "PlanQuestionAnswer_questionId_userId_key" ON "PlanQuestionAnswer"("questionId", "userId");
CREATE INDEX "PlanQuestionAnswer_userId_idx" ON "PlanQuestionAnswer"("userId");

ALTER TABLE "PlanQuestion" ADD CONSTRAINT "PlanQuestion_planId_fkey" FOREIGN KEY ("planId") REFERENCES "SubscriptionPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlanQuestionOption" ADD CONSTRAINT "PlanQuestionOption_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "PlanQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlanQuestionAnswer" ADD CONSTRAINT "PlanQuestionAnswer_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "PlanQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlanQuestionAnswer" ADD CONSTRAINT "PlanQuestionAnswer_optionId_fkey" FOREIGN KEY ("optionId") REFERENCES "PlanQuestionOption"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlanQuestionAnswer" ADD CONSTRAINT "PlanQuestionAnswer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

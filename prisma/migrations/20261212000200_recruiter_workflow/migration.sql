ALTER TABLE "ResultShare"
  ADD COLUMN "grantId" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  ADD COLUMN "shortlistedAt" TIMESTAMP(3),
  ADD COLUMN "reviewStartedAt" TIMESTAMP(3),
  ADD COLUMN "contactStatus" TEXT NOT NULL DEFAULT 'NONE'
    CHECK ("contactStatus" IN ('NONE','REQUESTED','ACCEPTED','DECLINED'));
ALTER TABLE "ResultShare" ALTER COLUMN "grantId" DROP DEFAULT;
CREATE UNIQUE INDEX "ResultShare_grantId_key" ON "ResultShare"("grantId");
ALTER TABLE "InterviewEvaluationShare"
  ADD COLUMN "shortlistedAt" TIMESTAMP(3),
  ADD COLUMN "reviewStartedAt" TIMESTAMP(3),
  ADD COLUMN "contactStatus" TEXT NOT NULL DEFAULT 'NONE'
    CHECK ("contactStatus" IN ('NONE','REQUESTED','ACCEPTED','DECLINED'));

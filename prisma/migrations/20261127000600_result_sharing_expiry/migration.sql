ALTER TABLE "Result"
ADD COLUMN "sharingExpiresAt" TIMESTAMP(3);

UPDATE "Result"
SET "sharingExpiresAt" = "createdAt" + INTERVAL '6 months';

ALTER TABLE "Result"
ALTER COLUMN "sharingExpiresAt" SET NOT NULL;

CREATE INDEX "Result_sharingExpiresAt_idx" ON "Result"("sharingExpiresAt");

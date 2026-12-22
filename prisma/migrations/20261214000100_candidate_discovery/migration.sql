ALTER TABLE "InterviewEvaluationShare"
  ADD COLUMN "listedAt" TIMESTAMP(3),
  ADD COLUMN "listingHeadline" TEXT,
  ADD COLUMN "listingProject" TEXT,
  ADD COLUMN "listingQuote" TEXT,
  ADD COLUMN "listingQuizGrants" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD CONSTRAINT "listing_requires_consent" CHECK (
    ("listedAt" IS NULL AND "listingHeadline" IS NULL AND "listingProject" IS NULL
      AND "listingQuote" IS NULL AND cardinality("listingQuizGrants") = 0)
    OR ("listedAt" IS NOT NULL AND "listingHeadline" IS NOT NULL AND "listingProject" IS NOT NULL)
  );

CREATE INDEX "interview_directory_by_organization" ON "InterviewEvaluationShare" ("organizationId", "listedAt")
  WHERE "listedAt" IS NOT NULL AND "revokedAt" IS NULL;

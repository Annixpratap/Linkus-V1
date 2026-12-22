-- A candidate-approved full transcript copied onto one listing grant.
ALTER TABLE "InterviewEvaluationShare" ADD COLUMN "listingTranscript" JSONB;

ALTER TABLE "InterviewEvaluationShare" ADD CONSTRAINT "listing_transcript_requires_listing"
  CHECK ("listingTranscript" IS NULL OR "listedAt" IS NOT NULL);

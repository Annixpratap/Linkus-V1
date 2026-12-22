ALTER TABLE "CandidateProfile"
  DROP CONSTRAINT "CandidateProfile_resume_metadata_complete",
  ADD CONSTRAINT "CandidateProfile_resume_metadata_complete"
  CHECK (
    ("resumeStorageKey" IS NULL AND "resumeFileName" IS NULL AND "resumeSizeBytes" IS NULL AND "resumeUploadedAt" IS NULL)
    OR
    (
      "resumeStorageKey" IS NOT NULL
      AND "resumeFileName" IS NOT NULL
      AND "resumeSizeBytes" IS NOT NULL
      AND "resumeSizeBytes" BETWEEN 1 AND 5242880
      AND "resumeUploadedAt" IS NOT NULL
    )
  );

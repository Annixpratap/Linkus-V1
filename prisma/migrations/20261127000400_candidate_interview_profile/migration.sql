ALTER TABLE "CandidateProfile"
  ADD COLUMN "headline" TEXT,
  ADD COLUMN "summary" TEXT,
  ADD COLUMN "institution" TEXT,
  ADD COLUMN "degree" TEXT,
  ADD COLUMN "graduationYear" INTEGER,
  ADD COLUMN "portfolioUrl" TEXT,
  ADD COLUMN "githubUrl" TEXT,
  ADD COLUMN "resumeStorageKey" TEXT,
  ADD COLUMN "resumeFileName" TEXT,
  ADD COLUMN "resumeSizeBytes" INTEGER,
  ADD COLUMN "resumeUploadedAt" TIMESTAMPTZ(3);

CREATE UNIQUE INDEX "CandidateProfile_resumeStorageKey_key"
  ON "CandidateProfile"("resumeStorageKey");

ALTER TABLE "CandidateProfile"
  ADD CONSTRAINT "CandidateProfile_graduationYear_range"
  CHECK ("graduationYear" IS NULL OR "graduationYear" BETWEEN 1950 AND 2150),
  ADD CONSTRAINT "CandidateProfile_resume_metadata_complete"
  CHECK (
    ("resumeStorageKey" IS NULL AND "resumeFileName" IS NULL AND "resumeSizeBytes" IS NULL AND "resumeUploadedAt" IS NULL)
    OR
    ("resumeStorageKey" IS NOT NULL AND "resumeFileName" IS NOT NULL AND "resumeSizeBytes" BETWEEN 1 AND 5242880 AND "resumeUploadedAt" IS NOT NULL)
  );

CREATE TABLE "CandidateProject" (
  "id" TEXT NOT NULL,
  "profileId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "projectUrl" TEXT,
  "position" INTEGER NOT NULL,
  CONSTRAINT "CandidateProject_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CandidateProject_position_range" CHECK ("position" BETWEEN 0 AND 4)
);

CREATE UNIQUE INDEX "CandidateProject_profileId_position_key"
  ON "CandidateProject"("profileId", "position");
CREATE INDEX "CandidateProject_profileId_position_idx"
  ON "CandidateProject"("profileId", "position");

ALTER TABLE "CandidateProject"
  ADD CONSTRAINT "CandidateProject_profileId_fkey"
  FOREIGN KEY ("profileId") REFERENCES "CandidateProfile"("userId")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "InterviewAvailability" (
  "id" TEXT NOT NULL,
  "interviewerId" TEXT NOT NULL,
  "domainId" TEXT NOT NULL,
  "startsAt" TIMESTAMPTZ(3) NOT NULL,
  "endsAt" TIMESTAMPTZ(3) NOT NULL,
  "timeZone" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "InterviewAvailability_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "interview_availability_timing" CHECK (
    "endsAt" = "startsAt" + INTERVAL '60 minutes'
  ),
  CONSTRAINT "interview_availability_status" CHECK (
    "status" IN ('OPEN', 'BOOKED', 'CANCELLED')
  ),
  CONSTRAINT "interview_availability_timezone" CHECK (length(trim("timeZone")) BETWEEN 1 AND 128),
  CONSTRAINT "InterviewAvailability_interviewerId_fkey" FOREIGN KEY ("interviewerId")
    REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "InterviewAvailability_domainId_fkey" FOREIGN KEY ("domainId")
    REFERENCES "Domain"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

ALTER TABLE "InterviewSession" ADD COLUMN "availabilityId" TEXT;
CREATE UNIQUE INDEX "InterviewSession_availabilityId_key"
  ON "InterviewSession"("availabilityId");
ALTER TABLE "InterviewSession"
  ADD CONSTRAINT "InterviewSession_availabilityId_fkey" FOREIGN KEY ("availabilityId")
  REFERENCES "InterviewAvailability"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "InterviewAvailability_interviewerId_status_startsAt_endsAt_idx"
  ON "InterviewAvailability"("interviewerId", "status", "startsAt", "endsAt");
CREATE INDEX "InterviewAvailability_domainId_status_startsAt_idx"
  ON "InterviewAvailability"("domainId", "status", "startsAt");

CREATE TABLE "InterviewSession" (
  "id" TEXT NOT NULL,
  "candidateId" TEXT NOT NULL,
  "interviewerId" TEXT NOT NULL,
  "domainId" TEXT NOT NULL,
  "startsAt" TIMESTAMPTZ(3) NOT NULL,
  "endsAt" TIMESTAMPTZ(3) NOT NULL,
  "durationMinutes" INTEGER NOT NULL DEFAULT 60,
  "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
  "meetingUrl" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "InterviewSession_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "interview_session_timing" CHECK (
    "durationMinutes" = 60
    AND "endsAt" = "startsAt" + INTERVAL '60 minutes'
  ),
  CONSTRAINT "interview_session_status" CHECK (
    "status" IN (
      'SCHEDULED',
      'IN_PROGRESS',
      'COMPLETED',
      'CANCELLED',
      'REASSIGNMENT_REQUIRED',
      'NO_SHOW_REVIEW',
      'NO_SHOW_RECORDED'
    )
  ),
  CONSTRAINT "interview_session_meeting_url" CHECK (
    "meetingUrl" IS NULL OR "meetingUrl" ~ '^https://[^[:space:]]+$'
  ),
  CONSTRAINT "InterviewSession_candidateId_fkey" FOREIGN KEY ("candidateId")
    REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "InterviewSession_interviewerId_fkey" FOREIGN KEY ("interviewerId")
    REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "InterviewSession_domainId_fkey" FOREIGN KEY ("domainId")
    REFERENCES "Domain"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "InterviewSession_candidateId_status_startsAt_idx"
  ON "InterviewSession"("candidateId", "status", "startsAt");
CREATE INDEX "InterviewSession_interviewerId_status_startsAt_idx"
  ON "InterviewSession"("interviewerId", "status", "startsAt");
CREATE INDEX "InterviewSession_domainId_startsAt_idx"
  ON "InterviewSession"("domainId", "startsAt");

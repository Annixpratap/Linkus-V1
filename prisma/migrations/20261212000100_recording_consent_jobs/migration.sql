CREATE TABLE "InterviewRecordingConsent" (
  "id" TEXT PRIMARY KEY,
  "sessionId" TEXT NOT NULL REFERENCES "InterviewSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "participantId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "interviewerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "policyVersion" TEXT NOT NULL,
  "accepted" BOOLEAN NOT NULL,
  "decidedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "InterviewRecordingConsent_sessionId_participantId_decidedAt_idx"
  ON "InterviewRecordingConsent"("sessionId", "participantId", "decidedAt");
CREATE TABLE "InterviewRecordingJob" (
  "id" TEXT PRIMARY KEY,
  "sessionId" TEXT NOT NULL REFERENCES "InterviewSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "generation" INTEGER NOT NULL CHECK ("generation" > 0),
  "operation" TEXT NOT NULL CHECK ("operation" IN ('START', 'STOP')),
  "status" TEXT NOT NULL DEFAULT 'PENDING' CHECK ("status" IN ('PENDING', 'CANCELLED', 'COMPLETED', 'FAILED')),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("sessionId", "generation", "operation")
);
CREATE INDEX "InterviewRecordingJob_status_createdAt_idx" ON "InterviewRecordingJob"("status", "createdAt");

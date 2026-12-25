-- An administrator with a personal or employment conflict steps aside from one
-- interviewer application. The reason is private to operators.
CREATE TABLE "ApplicationRecusal" (
  "applicationId" TEXT NOT NULL REFERENCES "InterviewerApplication"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "reviewerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "reason" TEXT NOT NULL CHECK (char_length("reason") BETWEEN 10 AND 1000),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("applicationId", "reviewerId")
);

-- Private mock interview history. Visible only to its candidate; never joined
-- to employer, ranking or evaluation records.
CREATE TABLE "PracticeSession" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "topicId" TEXT NOT NULL,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "coveredPoints" INTEGER,
  "totalPoints" INTEGER NOT NULL CHECK ("totalPoints" > 0),
  CONSTRAINT "practice_rating_on_completion" CHECK (
    ("completedAt" IS NULL AND "coveredPoints" IS NULL)
    OR ("completedAt" IS NOT NULL AND "coveredPoints" BETWEEN 0 AND "totalPoints")
  )
);
CREATE INDEX "PracticeSession_userId_startedAt_idx" ON "PracticeSession" ("userId", "startedAt");

CREATE TABLE "PracticeTurn" (
  "sessionId" TEXT NOT NULL REFERENCES "PracticeSession"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "position" INTEGER NOT NULL CHECK ("position" BETWEEN 0 AND 2),
  "question" TEXT NOT NULL,
  "answer" TEXT NOT NULL CHECK (char_length("answer") BETWEEN 10 AND 780),
  "observation" TEXT NOT NULL,
  "next" TEXT NOT NULL,
  PRIMARY KEY ("sessionId", "position")
);

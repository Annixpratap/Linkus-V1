ALTER TABLE "InterviewSession"
  ADD COLUMN "rescheduleCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "noShowOutcome" TEXT;

ALTER TABLE "InterviewSession"
  ADD CONSTRAINT "interview_session_reschedule_count"
    CHECK ("rescheduleCount" BETWEEN 0 AND 1),
  ADD CONSTRAINT "interview_session_no_show_outcome"
    CHECK (
      ("status" = 'NO_SHOW_RECORDED' AND "noShowOutcome" IS NOT NULL AND "noShowOutcome" IN (
        'CANDIDATE_NO_SHOW', 'INTERVIEWER_NO_SHOW', 'NO_FAULT_FOUND', 'INCONCLUSIVE'
      ))
      OR ("status" <> 'NO_SHOW_RECORDED' AND "noShowOutcome" IS NULL)
    );

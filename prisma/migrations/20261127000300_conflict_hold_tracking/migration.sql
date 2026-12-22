ALTER TABLE "InterviewConflict" ADD COLUMN "blocking" BOOLEAN NOT NULL DEFAULT TRUE;
UPDATE "InterviewConflict" SET "blocking" = FALSE WHERE "status" = 'CLEARED';
UPDATE "InterviewConflict" conflict SET "blocking" = FALSE
FROM "InterviewSession" session
WHERE conflict."sessionId" = session."id" AND conflict."status" = 'RECUSED'
  AND session."interviewerId" <> conflict."declarerId";
ALTER TABLE "InterviewConflict" ADD CONSTRAINT "interview_conflict_blocking_state" CHECK (
  ("status" = 'OPEN' AND "blocking")
  OR ("status" = 'CLEARED' AND NOT "blocking")
  OR "status" = 'RECUSED'
);

CREATE OR REPLACE FUNCTION protect_interview_conflict_decision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE'
    OR NEW."id" IS DISTINCT FROM OLD."id"
    OR NEW."sessionId" IS DISTINCT FROM OLD."sessionId"
    OR NEW."declarerId" IS DISTINCT FROM OLD."declarerId"
    OR NEW."explanation" IS DISTINCT FROM OLD."explanation"
    OR NEW."createdAt" IS DISTINCT FROM OLD."createdAt"
  THEN RAISE EXCEPTION 'Conflict declaration content is immutable'; END IF;
  IF OLD."status" = 'OPEN'
    AND NEW."status" IN ('CLEARED', 'RECUSED')
    AND ((NEW."status" = 'CLEARED' AND NOT NEW."blocking") OR (NEW."status" = 'RECUSED' AND NEW."blocking"))
    AND NEW."reviewedById" IS NOT NULL
    AND length(trim(NEW."reviewNote")) BETWEEN 5 AND 1000
    AND NEW."reviewedAt" IS NOT NULL
  THEN RETURN NEW; END IF;
  IF OLD."status" = 'RECUSED' AND OLD."blocking" AND NOT NEW."blocking"
    AND NEW."status" = OLD."status"
    AND NEW."reviewedById" IS NOT DISTINCT FROM OLD."reviewedById"
    AND NEW."reviewNote" IS NOT DISTINCT FROM OLD."reviewNote"
    AND NEW."reviewedAt" IS NOT DISTINCT FROM OLD."reviewedAt"
  THEN RETURN NEW; END IF;
  RAISE EXCEPTION 'Conflict decisions are immutable except when reassignment clears a recusal hold';
END $$;

CREATE OR REPLACE FUNCTION validate_interview_evaluation_share() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."revokedAt" IS NULL AND NOT EXISTS (
    SELECT 1 FROM "InterviewEvaluation" evaluation
    JOIN "InterviewSession" session ON session."id" = evaluation."sessionId"
    WHERE evaluation."id" = NEW."evaluationId"
      AND evaluation."status" = 'PUBLISHED'
      AND session."candidateId" = NEW."candidateId"
      AND NOT EXISTS (
        SELECT 1 FROM "InterviewConflict" conflict
        WHERE conflict."sessionId" = session."id" AND conflict."declarerId" = evaluation."evaluatorId"
          AND conflict."blocking" = TRUE
      )
  ) THEN RAISE EXCEPTION 'Only a published, conflict-cleared evaluation can be shared'; END IF;
  RETURN NEW;
END $$;

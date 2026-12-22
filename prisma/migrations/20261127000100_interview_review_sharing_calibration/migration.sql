ALTER TABLE "InterviewEvaluation"
  ADD COLUMN "correctsEvaluationId" TEXT,
  ADD COLUMN "correctedById" TEXT,
  ADD COLUMN "correctionReason" TEXT,
  ADD CONSTRAINT "interview_evaluation_correction_fields" CHECK (
    ("revision" = 1 AND "correctsEvaluationId" IS NULL AND "correctedById" IS NULL AND "correctionReason" IS NULL)
    OR ("revision" > 1 AND "correctsEvaluationId" IS NOT NULL AND "correctedById" IS NOT NULL AND length(trim("correctionReason")) BETWEEN 10 AND 1000)
  ),
  ADD CONSTRAINT "InterviewEvaluation_correctsEvaluationId_fkey" FOREIGN KEY ("correctsEvaluationId") REFERENCES "InterviewEvaluation"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "InterviewEvaluation_correctedById_fkey" FOREIGN KEY ("correctedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "InterviewEvaluation_sessionId_status_revision_idx" ON "InterviewEvaluation"("sessionId", "status", "revision");

CREATE FUNCTION validate_interview_evaluation_correction() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."revision" > 1 THEN
    IF NOT EXISTS (
      SELECT 1 FROM "InterviewEvaluation" source
      WHERE source."id" = NEW."correctsEvaluationId"
        AND source."status" = 'PUBLISHED'
        AND source."sessionId" = NEW."sessionId"
        AND source."rubricVersionId" = NEW."rubricVersionId"
    ) THEN
      RAISE EXCEPTION 'A correction must reference a published evaluation in the same session and rubric';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER valid_interview_evaluation_correction BEFORE INSERT ON "InterviewEvaluation"
  FOR EACH ROW EXECUTE FUNCTION validate_interview_evaluation_correction();

CREATE TABLE "InterviewConflict" (
  "id" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "declarerId" TEXT NOT NULL,
  "explanation" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "reviewedById" TEXT,
  "reviewNote" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewedAt" TIMESTAMP(3),
  CONSTRAINT "InterviewConflict_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "interview_conflict_state" CHECK (
    length(trim("explanation")) BETWEEN 10 AND 1000
    AND "status" IN ('OPEN', 'CLEARED', 'RECUSED')
    AND (("status" = 'OPEN' AND "reviewedById" IS NULL AND "reviewNote" IS NULL AND "reviewedAt" IS NULL)
      OR ("status" IN ('CLEARED', 'RECUSED') AND "reviewedById" IS NOT NULL AND length(trim("reviewNote")) BETWEEN 5 AND 1000 AND "reviewedAt" IS NOT NULL))
  ),
  CONSTRAINT "InterviewConflict_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "InterviewSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "InterviewConflict_declarerId_fkey" FOREIGN KEY ("declarerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "InterviewConflict_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "InterviewConflict_one_open_declaration" ON "InterviewConflict"("sessionId", "declarerId") WHERE "status" = 'OPEN';
CREATE INDEX "InterviewConflict_sessionId_status_idx" ON "InterviewConflict"("sessionId", "status");
CREATE INDEX "InterviewConflict_status_createdAt_idx" ON "InterviewConflict"("status", "createdAt");

CREATE FUNCTION protect_interview_conflict_decision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."status" <> 'OPEN' OR TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Conflict declarations and operator decisions are immutable';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER immutable_interview_conflict_decision BEFORE UPDATE OR DELETE ON "InterviewConflict"
  FOR EACH ROW EXECUTE FUNCTION protect_interview_conflict_decision();

CREATE TABLE "InterviewEvaluationShare" (
  "id" TEXT NOT NULL,
  "evaluationId" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "candidateId" TEXT NOT NULL,
  "grantedById" TEXT NOT NULL,
  "displayName" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "revokedAt" TIMESTAMP(3),
  CONSTRAINT "InterviewEvaluationShare_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "interview_evaluation_share_display_name" CHECK (length(trim("displayName")) BETWEEN 2 AND 100),
  CONSTRAINT "InterviewEvaluationShare_evaluationId_fkey" FOREIGN KEY ("evaluationId") REFERENCES "InterviewEvaluation"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "InterviewEvaluationShare_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "InterviewEvaluationShare_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "InterviewEvaluationShare_grantedById_fkey" FOREIGN KEY ("grantedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "InterviewEvaluationShare_one_active_grant" ON "InterviewEvaluationShare"("evaluationId", "organizationId") WHERE "revokedAt" IS NULL;
CREATE INDEX "InterviewEvaluationShare_organizationId_revokedAt_createdAt_idx" ON "InterviewEvaluationShare"("organizationId", "revokedAt", "createdAt");
CREATE INDEX "InterviewEvaluationShare_evaluationId_organizationId_revokedAt_idx" ON "InterviewEvaluationShare"("evaluationId", "organizationId", "revokedAt");

CREATE FUNCTION validate_interview_evaluation_share() RETURNS trigger LANGUAGE plpgsql AS $$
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
          AND conflict."status" IN ('OPEN', 'RECUSED')
      )
  ) THEN RAISE EXCEPTION 'Only a published, conflict-cleared evaluation can be shared'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER valid_interview_evaluation_share BEFORE INSERT OR UPDATE ON "InterviewEvaluationShare"
  FOR EACH ROW EXECUTE FUNCTION validate_interview_evaluation_share();

CREATE TABLE "InterviewCalibrationCase" (
  "id" TEXT NOT NULL,
  "rubricVersionId" TEXT NOT NULL,
  "createdById" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "scenario" TEXT NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT TRUE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InterviewCalibrationCase_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "interview_calibration_case_content" CHECK (length(trim("title")) BETWEEN 2 AND 100 AND length(trim("scenario")) BETWEEN 20 AND 3000),
  CONSTRAINT "InterviewCalibrationCase_rubricVersionId_fkey" FOREIGN KEY ("rubricVersionId") REFERENCES "InterviewRubricVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "InterviewCalibrationCase_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "InterviewCalibrationCase_rubricVersionId_active_createdAt_idx" ON "InterviewCalibrationCase"("rubricVersionId", "active", "createdAt");

CREATE TABLE "InterviewCalibrationReview" (
  "id" TEXT NOT NULL,
  "caseId" TEXT NOT NULL,
  "reviewerId" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "submittedAt" TIMESTAMP(3),
  CONSTRAINT "InterviewCalibrationReview_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "interview_calibration_review_state" CHECK (("status" = 'DRAFT' AND "submittedAt" IS NULL) OR ("status" = 'SUBMITTED' AND "submittedAt" IS NOT NULL)),
  CONSTRAINT "InterviewCalibrationReview_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "InterviewCalibrationCase"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "InterviewCalibrationReview_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "InterviewCalibrationReview_caseId_reviewerId_key" ON "InterviewCalibrationReview"("caseId", "reviewerId");
CREATE INDEX "InterviewCalibrationReview_caseId_submittedAt_idx" ON "InterviewCalibrationReview"("caseId", "submittedAt");

CREATE TABLE "InterviewCalibrationRating" (
  "reviewId" TEXT NOT NULL,
  "criterionId" TEXT NOT NULL,
  "rating" INTEGER NOT NULL,
  CONSTRAINT "InterviewCalibrationRating_pkey" PRIMARY KEY ("reviewId", "criterionId"),
  CONSTRAINT "interview_calibration_rating_range" CHECK ("rating" BETWEEN 0 AND 4),
  CONSTRAINT "InterviewCalibrationRating_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "InterviewCalibrationReview"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "InterviewCalibrationRating_criterionId_fkey" FOREIGN KEY ("criterionId") REFERENCES "InterviewRubricCriterion"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE FUNCTION protect_interview_calibration_review() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."status" = 'SUBMITTED' OR TG_OP = 'DELETE' OR NEW."status" <> 'SUBMITTED' THEN
    RAISE EXCEPTION 'Submitted calibration reviews are immutable';
  END IF;
  IF (SELECT count(*) FROM "InterviewCalibrationRating" WHERE "reviewId" = OLD."id") < 1
    OR (SELECT count(*) FROM "InterviewCalibrationRating" rating JOIN "InterviewCalibrationCase" calibration ON calibration."id" = OLD."caseId" JOIN "InterviewRubricCriterion" criterion ON criterion."id" = rating."criterionId" AND criterion."versionId" = calibration."rubricVersionId" WHERE rating."reviewId" = OLD."id")
      <> (SELECT count(*) FROM "InterviewRubricCriterion" criterion JOIN "InterviewCalibrationCase" calibration ON calibration."rubricVersionId" = criterion."versionId" WHERE calibration."id" = OLD."caseId")
  THEN RAISE EXCEPTION 'Calibration review must rate every rubric criterion exactly once'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER immutable_interview_calibration_review BEFORE UPDATE OR DELETE ON "InterviewCalibrationReview"
  FOR EACH ROW EXECUTE FUNCTION protect_interview_calibration_review();
CREATE FUNCTION protect_submitted_calibration_rating() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE target_review text; review_status text; expected_version text; actual_version text;
BEGIN
  target_review := CASE WHEN TG_OP = 'DELETE' THEN OLD."reviewId" ELSE NEW."reviewId" END;
  SELECT review."status", calibration."rubricVersionId" INTO review_status, expected_version
    FROM "InterviewCalibrationReview" review JOIN "InterviewCalibrationCase" calibration ON calibration."id" = review."caseId"
    WHERE review."id" = target_review FOR UPDATE OF review;
  IF review_status IS DISTINCT FROM 'DRAFT' THEN RAISE EXCEPTION 'Submitted calibration ratings are immutable'; END IF;
  IF TG_OP <> 'DELETE' THEN
    SELECT "versionId" INTO actual_version FROM "InterviewRubricCriterion" WHERE "id" = NEW."criterionId";
    IF actual_version IS DISTINCT FROM expected_version THEN RAISE EXCEPTION 'Calibration rating criterion must match the case rubric'; END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER immutable_submitted_calibration_rating BEFORE INSERT OR UPDATE OR DELETE ON "InterviewCalibrationRating"
  FOR EACH ROW EXECUTE FUNCTION protect_submitted_calibration_rating();

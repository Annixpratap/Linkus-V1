ALTER TABLE "InterviewEvaluationShare"
  ADD CONSTRAINT "interview_evaluation_share_owner_is_grantor" CHECK ("candidateId" = "grantedById");

CREATE OR REPLACE FUNCTION validate_interview_evaluation_correction() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE source_revision integer;
BEGIN
  IF NEW."revision" > 1 THEN
    SELECT source."revision" INTO source_revision
    FROM "InterviewEvaluation" source
    JOIN "User" corrector ON corrector."id" = NEW."correctedById" AND corrector."active" = TRUE
    JOIN "UserRole" role ON role."userId" = corrector."id" AND role."role" = 'ADMIN'
    WHERE source."id" = NEW."correctsEvaluationId"
      AND source."status" = 'PUBLISHED'
      AND source."sessionId" = NEW."sessionId"
      AND source."rubricVersionId" = NEW."rubricVersionId";
    IF source_revision IS NULL OR NEW."revision" <= source_revision THEN
      RAISE EXCEPTION 'Correction must reference an earlier published revision and an active administrator';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION protect_interview_conflict_decision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE'
    OR OLD."status" <> 'OPEN'
    OR NEW."id" IS DISTINCT FROM OLD."id"
    OR NEW."sessionId" IS DISTINCT FROM OLD."sessionId"
    OR NEW."declarerId" IS DISTINCT FROM OLD."declarerId"
    OR NEW."explanation" IS DISTINCT FROM OLD."explanation"
    OR NEW."createdAt" IS DISTINCT FROM OLD."createdAt"
    OR NEW."status" NOT IN ('CLEARED', 'RECUSED')
  THEN RAISE EXCEPTION 'Conflict declaration content and operator decisions are immutable'; END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION protect_interview_calibration_review() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE expected_count integer; recorded_count integer; matching_count integer;
BEGIN
  IF TG_OP = 'DELETE'
    OR OLD."status" = 'SUBMITTED'
    OR NEW."status" <> 'SUBMITTED'
    OR NEW."id" IS DISTINCT FROM OLD."id"
    OR NEW."caseId" IS DISTINCT FROM OLD."caseId"
    OR NEW."reviewerId" IS DISTINCT FROM OLD."reviewerId"
  THEN RAISE EXCEPTION 'Submitted calibration reviews are immutable'; END IF;
  SELECT count(*) INTO expected_count
    FROM "InterviewRubricCriterion" criterion
    JOIN "InterviewCalibrationCase" calibration ON calibration."rubricVersionId" = criterion."versionId"
    WHERE calibration."id" = OLD."caseId";
  SELECT count(*) INTO recorded_count FROM "InterviewCalibrationRating" WHERE "reviewId" = OLD."id";
  SELECT count(*) INTO matching_count
    FROM "InterviewCalibrationRating" rating
    JOIN "InterviewRubricCriterion" criterion ON criterion."id" = rating."criterionId"
    JOIN "InterviewCalibrationCase" calibration ON calibration."rubricVersionId" = criterion."versionId"
    WHERE calibration."id" = OLD."caseId" AND rating."reviewId" = OLD."id";
  IF expected_count < 1 OR recorded_count <> expected_count OR matching_count <> expected_count THEN
    RAISE EXCEPTION 'Calibration review must rate every rubric criterion exactly once';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION protect_submitted_calibration_rating() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE target_review text; review_status text; expected_version text; actual_version text;
BEGIN
  target_review := CASE WHEN TG_OP = 'DELETE' THEN OLD."reviewId" ELSE NEW."reviewId" END;
  SELECT review."status", calibration."rubricVersionId" INTO review_status, expected_version
    FROM "InterviewCalibrationReview" review
    JOIN "InterviewCalibrationCase" calibration ON calibration."id" = review."caseId"
    WHERE review."id" = target_review FOR UPDATE OF review;
  IF review_status IS DISTINCT FROM 'DRAFT' THEN RAISE EXCEPTION 'Submitted calibration ratings are immutable'; END IF;
  IF TG_OP <> 'DELETE' THEN
    SELECT "versionId" INTO actual_version FROM "InterviewRubricCriterion" WHERE "id" = NEW."criterionId";
    IF actual_version IS DISTINCT FROM expected_version THEN RAISE EXCEPTION 'Calibration rating criterion must match the case rubric'; END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;

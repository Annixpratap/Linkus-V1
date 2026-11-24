ALTER TABLE "UserRole" ADD CONSTRAINT "known_role" CHECK (role IN ('CANDIDATE','ADMIN','EMPLOYER'));
ALTER TABLE "AssessmentVersion" ADD CONSTRAINT "version_rules" CHECK (number > 0 AND "timeLimitMinutes" BETWEEN 1 AND 180 AND status IN ('DRAFT','PUBLISHED'));
ALTER TABLE "Question" ADD CONSTRAINT "positive_points" CHECK (points = 1);
ALTER TABLE "Result" ADD CONSTRAINT "valid_score" CHECK ("maxPoints" > 0 AND points BETWEEN 0 AND "maxPoints" AND percentage BETWEEN 0 AND 100);
ALTER TABLE "InterviewerApplication" ADD CONSTRAINT "application_rules" CHECK (years BETWEEN 0 AND 60 AND status IN ('PENDING','APPROVED','REJECTED'));

CREATE FUNCTION protect_published_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status = 'PUBLISHED' THEN RAISE EXCEPTION 'Published assessment versions are immutable'; END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER immutable_version BEFORE UPDATE OR DELETE ON "AssessmentVersion" FOR EACH ROW EXECUTE FUNCTION protect_published_version();

CREATE FUNCTION protect_published_content() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE old_version text; new_version text;
BEGIN
  IF TG_TABLE_NAME = 'Question' THEN
    IF TG_OP <> 'INSERT' THEN old_version := OLD."versionId"; END IF;
    IF TG_OP <> 'DELETE' THEN new_version := NEW."versionId"; END IF;
  ELSE
    IF TG_OP <> 'INSERT' THEN SELECT "versionId" INTO old_version FROM "Question" WHERE id = OLD."questionId"; END IF;
    IF TG_OP <> 'DELETE' THEN SELECT "versionId" INTO new_version FROM "Question" WHERE id = NEW."questionId"; END IF;
  END IF;
  -- Locks the same version row as publication, closing the edit/publish race.
  PERFORM id FROM "AssessmentVersion" WHERE id IN (old_version, new_version) ORDER BY id FOR UPDATE;
  IF EXISTS (SELECT 1 FROM "AssessmentVersion" WHERE id IN (old_version, new_version) AND status = 'PUBLISHED') THEN
    RAISE EXCEPTION 'Published questions and options are immutable';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER immutable_question BEFORE INSERT OR UPDATE OR DELETE ON "Question" FOR EACH ROW EXECUTE FUNCTION protect_published_content();
CREATE TRIGGER immutable_option BEFORE INSERT OR UPDATE OR DELETE ON "Option" FOR EACH ROW EXECUTE FUNCTION protect_published_content();

CREATE FUNCTION validate_attempt_answer() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE attempt_version text; question_version text; option_question text; submitted timestamp; due timestamp;
BEGIN
  SELECT "versionId", "submittedAt", deadline INTO attempt_version, submitted, due FROM "Attempt" WHERE id = NEW."attemptId" FOR UPDATE;
  SELECT "versionId" INTO question_version FROM "Question" WHERE id = NEW."questionId";
  SELECT "questionId" INTO option_question FROM "Option" WHERE id = NEW."optionId";
  IF attempt_version IS DISTINCT FROM question_version OR option_question IS DISTINCT FROM NEW."questionId" THEN RAISE EXCEPTION 'Answer does not belong to attempt version'; END IF;
  IF submitted IS NOT NULL OR due <= clock_timestamp() THEN RAISE EXCEPTION 'Attempt has ended'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER valid_attempt_answer BEFORE INSERT OR UPDATE ON "AttemptAnswer" FOR EACH ROW EXECUTE FUNCTION validate_attempt_answer();

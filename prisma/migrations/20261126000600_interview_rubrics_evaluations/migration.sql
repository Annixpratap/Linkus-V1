CREATE TABLE "InterviewRubric" (
  "id" TEXT NOT NULL,
  "domainId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "InterviewRubric_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "interview_rubric_title" CHECK (length(trim("title")) BETWEEN 2 AND 100),
  CONSTRAINT "InterviewRubric_domainId_fkey" FOREIGN KEY ("domainId") REFERENCES "Domain"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "InterviewRubric_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "InterviewRubric_domainId_title_key" ON "InterviewRubric"("domainId", "title");

CREATE FUNCTION protect_published_interview_rubric() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "InterviewRubricVersion" WHERE "rubricId" = OLD."id" AND "status" = 'PUBLISHED') THEN
    RAISE EXCEPTION 'Rubrics with published versions are immutable';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER immutable_interview_rubric BEFORE UPDATE OR DELETE ON "InterviewRubric"
  FOR EACH ROW EXECUTE FUNCTION protect_published_interview_rubric();

CREATE TABLE "InterviewRubricVersion" (
  "id" TEXT NOT NULL,
  "rubricId" TEXT NOT NULL,
  "number" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "publishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InterviewRubricVersion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "interview_rubric_version_rules" CHECK (
    "number" > 0 AND (
      ("status" = 'DRAFT' AND "publishedAt" IS NULL)
      OR ("status" = 'PUBLISHED' AND "publishedAt" IS NOT NULL)
    )
  ),
  CONSTRAINT "InterviewRubricVersion_rubricId_fkey" FOREIGN KEY ("rubricId") REFERENCES "InterviewRubric"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "InterviewRubricVersion_rubricId_number_key" ON "InterviewRubricVersion"("rubricId", "number");

CREATE TABLE "InterviewRubricCriterion" (
  "id" TEXT NOT NULL,
  "versionId" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "weight" INTEGER NOT NULL,
  "anchor0" TEXT NOT NULL,
  "anchor1" TEXT NOT NULL,
  "anchor2" TEXT NOT NULL,
  "anchor3" TEXT NOT NULL,
  "anchor4" TEXT NOT NULL,
  CONSTRAINT "InterviewRubricCriterion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "interview_rubric_criterion_rules" CHECK (
    "position" > 0 AND "weight" BETWEEN 1 AND 100
    AND length(trim("title")) BETWEEN 2 AND 100
    AND length(trim("description")) BETWEEN 2 AND 1000
    AND length(trim("anchor0")) BETWEEN 1 AND 500
    AND length(trim("anchor1")) BETWEEN 1 AND 500
    AND length(trim("anchor2")) BETWEEN 1 AND 500
    AND length(trim("anchor3")) BETWEEN 1 AND 500
    AND length(trim("anchor4")) BETWEEN 1 AND 500
  ),
  CONSTRAINT "InterviewRubricCriterion_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "InterviewRubricVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "InterviewRubricCriterion_id_versionId_key" UNIQUE ("id", "versionId")
);
CREATE UNIQUE INDEX "InterviewRubricCriterion_versionId_position_key" ON "InterviewRubricCriterion"("versionId", "position");

CREATE TABLE "InterviewEvaluation" (
  "id" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "rubricVersionId" TEXT NOT NULL,
  "evaluatorId" TEXT NOT NULL,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "score" DECIMAL(5,2),
  "submittedAt" TIMESTAMP(3),
  "publishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "InterviewEvaluation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "interview_evaluation_rules" CHECK (
    "revision" > 0 AND "status" IN ('DRAFT', 'SUBMITTED', 'PUBLISHED')
    AND ("score" IS NULL OR "score" BETWEEN 0 AND 100)
    AND (
      ("status" = 'DRAFT' AND "score" IS NULL AND "submittedAt" IS NULL AND "publishedAt" IS NULL)
      OR ("status" = 'SUBMITTED' AND "score" IS NOT NULL AND "submittedAt" IS NOT NULL AND "publishedAt" IS NULL)
      OR ("status" = 'PUBLISHED' AND "score" IS NOT NULL AND "submittedAt" IS NOT NULL AND "publishedAt" IS NOT NULL)
    )
  ),
  CONSTRAINT "InterviewEvaluation_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "InterviewSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "InterviewEvaluation_rubricVersionId_fkey" FOREIGN KEY ("rubricVersionId") REFERENCES "InterviewRubricVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "InterviewEvaluation_evaluatorId_fkey" FOREIGN KEY ("evaluatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "InterviewEvaluation_id_rubricVersionId_key" UNIQUE ("id", "rubricVersionId")
);
CREATE UNIQUE INDEX "InterviewEvaluation_sessionId_rubricVersionId_revision_key" ON "InterviewEvaluation"("sessionId", "rubricVersionId", "revision");
CREATE INDEX "InterviewEvaluation_status_createdAt_idx" ON "InterviewEvaluation"("status", "createdAt");

CREATE TABLE "InterviewEvaluationRating" (
  "evaluationId" TEXT NOT NULL,
  "rubricVersionId" TEXT NOT NULL,
  "criterionId" TEXT NOT NULL,
  "rating" INTEGER NOT NULL,
  "observation" TEXT,
  CONSTRAINT "InterviewEvaluationRating_pkey" PRIMARY KEY ("evaluationId", "criterionId"),
  CONSTRAINT "interview_evaluation_rating_rules" CHECK ("rating" BETWEEN 0 AND 4 AND ("observation" IS NULL OR length("observation") <= 2000)),
  CONSTRAINT "InterviewEvaluationRating_evaluation_fkey" FOREIGN KEY ("evaluationId", "rubricVersionId") REFERENCES "InterviewEvaluation"("id", "rubricVersionId") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "InterviewEvaluationRating_criterion_fkey" FOREIGN KEY ("criterionId", "rubricVersionId") REFERENCES "InterviewRubricCriterion"("id", "versionId") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE FUNCTION protect_published_interview_rubric_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."status" = 'PUBLISHED' THEN
    RAISE EXCEPTION 'Published interview rubric versions are immutable';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER immutable_interview_rubric_version BEFORE UPDATE OR DELETE ON "InterviewRubricVersion"
  FOR EACH ROW EXECUTE FUNCTION protect_published_interview_rubric_version();

CREATE FUNCTION protect_published_interview_criterion() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE target_version text; target_status text;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    target_version := OLD."versionId";
    SELECT "status" INTO target_status FROM "InterviewRubricVersion" WHERE id = target_version FOR UPDATE;
    IF target_status = 'PUBLISHED' THEN RAISE EXCEPTION 'Published interview rubric criteria are immutable'; END IF;
  END IF;
  IF TG_OP <> 'DELETE' THEN
    target_version := NEW."versionId";
    SELECT "status" INTO target_status FROM "InterviewRubricVersion" WHERE id = target_version FOR UPDATE;
    IF target_status = 'PUBLISHED' THEN RAISE EXCEPTION 'Published interview rubric criteria are immutable'; END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER immutable_interview_rubric_criterion BEFORE INSERT OR UPDATE OR DELETE ON "InterviewRubricCriterion"
  FOR EACH ROW EXECUTE FUNCTION protect_published_interview_criterion();

CREATE FUNCTION protect_submitted_interview_evaluation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."status" = 'PUBLISHED' THEN RAISE EXCEPTION 'Published interview evaluations are immutable'; END IF;
  IF OLD."status" = 'SUBMITTED' THEN
    IF TG_OP = 'DELETE'
      OR NEW."status" <> 'PUBLISHED'
      OR NEW."id" IS DISTINCT FROM OLD."id"
      OR NEW."sessionId" IS DISTINCT FROM OLD."sessionId"
      OR NEW."rubricVersionId" IS DISTINCT FROM OLD."rubricVersionId"
      OR NEW."evaluatorId" IS DISTINCT FROM OLD."evaluatorId"
      OR NEW."revision" IS DISTINCT FROM OLD."revision"
      OR NEW."score" IS DISTINCT FROM OLD."score"
      OR NEW."submittedAt" IS DISTINCT FROM OLD."submittedAt"
      OR NEW."createdAt" IS DISTINCT FROM OLD."createdAt"
      OR NEW."publishedAt" IS NULL
    THEN RAISE EXCEPTION 'Submitted interview evaluations are immutable except for publication'; END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER immutable_submitted_interview_evaluation BEFORE UPDATE OR DELETE ON "InterviewEvaluation"
  FOR EACH ROW EXECUTE FUNCTION protect_submitted_interview_evaluation();

CREATE FUNCTION protect_submitted_interview_rating() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE target_evaluation text; target_status text;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    target_evaluation := OLD."evaluationId";
    SELECT "status" INTO target_status FROM "InterviewEvaluation" WHERE id = target_evaluation FOR UPDATE;
    IF target_status <> 'DRAFT' THEN RAISE EXCEPTION 'Submitted interview ratings are immutable'; END IF;
  END IF;
  IF TG_OP <> 'DELETE' THEN
    target_evaluation := NEW."evaluationId";
    SELECT "status" INTO target_status FROM "InterviewEvaluation" WHERE id = target_evaluation FOR UPDATE;
    IF target_status <> 'DRAFT' THEN RAISE EXCEPTION 'Submitted interview ratings are immutable'; END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER immutable_submitted_interview_rating BEFORE INSERT OR UPDATE OR DELETE ON "InterviewEvaluationRating"
  FOR EACH ROW EXECUTE FUNCTION protect_submitted_interview_rating();

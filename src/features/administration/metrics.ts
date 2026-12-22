import { db } from "@/lib/db";
import { requireRole } from "@/features/identity/service";

type Measures = {
  attempts: number;
  finalized: number;
  firstSeconds: number | null;
  agreement: number | null;
  pairs: number;
  reviewSeconds: number | null;
  timed: number;
};

export async function pilotMetrics(userId: string) {
  await requireRole(userId, "ADMIN");
  const [metrics] = await db.$queryRaw<Measures[]>`
    WITH attempts AS (
      SELECT a."userId", r."createdAt" AS finished
      FROM "Attempt" a LEFT JOIN "Result" r ON r."attemptId" = a.id
    ), first_results AS (
      SELECT EXTRACT(EPOCH FROM (MIN(a.finished)-u."createdAt")) AS seconds
      FROM attempts a JOIN "User" u ON u.id=a."userId"
      GROUP BY u.id HAVING MIN(a.finished)>=u."createdAt"
    ), ratings AS (
      SELECT r."caseId",r.id,t."criterionId",t.rating
      FROM "InterviewCalibrationReview" r
      JOIN "InterviewCalibrationRating" t ON t."reviewId"=r.id
      WHERE r.status='SUBMITTED'
    ), comparisons AS (
      SELECT (a.rating=b.rating)::int AS agree FROM ratings a JOIN ratings b
        ON a."caseId"=b."caseId" AND a."criterionId"=b."criterionId" AND a.id<b.id
    ), reviews AS (
      SELECT "reviewStartedAt","shortlistedAt" FROM "ResultShare" s
        JOIN "Result" r ON r.id=s."resultId"
        WHERE s."revokedAt" IS NULL AND r.published AND r."sharingExpiresAt">CURRENT_TIMESTAMP
      UNION ALL
      SELECT "reviewStartedAt","shortlistedAt" FROM "InterviewEvaluationShare" s
        JOIN "InterviewEvaluation" e ON e.id=s."evaluationId"
        WHERE s."revokedAt" IS NULL AND e.status='PUBLISHED'
        AND NOT EXISTS (SELECT 1 FROM "InterviewEvaluation" n WHERE n."correctsEvaluationId"=e.id AND n.status='PUBLISHED')
        AND NOT EXISTS (SELECT 1 FROM "InterviewConflict" c WHERE c."sessionId"=e."sessionId" AND c.blocking)
    ), durations AS (
      SELECT EXTRACT(EPOCH FROM ("shortlistedAt"-"reviewStartedAt")) AS seconds
      FROM reviews WHERE "shortlistedAt">="reviewStartedAt"
    )
    SELECT COUNT(*)::int attempts, COUNT(finished)::int finalized,
      (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY seconds) FROM first_results) AS "firstSeconds",
      (SELECT AVG(agree)::float8 FROM comparisons) agreement,
      (SELECT COUNT(*)::int FROM comparisons) pairs,
      (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY seconds) FROM durations) AS "reviewSeconds",
      (SELECT COUNT(*)::int FROM durations) timed
    FROM attempts
  `;
  return metrics;
}

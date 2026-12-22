import { Prisma } from "@prisma/client";
import { z } from "zod";
import { calibrationSummary } from "./calibration";
import { db } from "@/lib/db";
import { AccessError, requireRole } from "@/features/identity/service";
import { InterviewInputError } from "./service";
import { enqueueInterviewNotification } from "./notifications";
import {membership,publishedEvaluation,type EvidenceFilter} from "@/features/recruiting/service";

const idSchema = z.string().trim().min(1).max(128);
const calibrationRatingsSchema = z.array(z.object({
  criterionId: idSchema,
  rating: z.number().int().min(0).max(4),
}).strict()).min(1).max(20);
const correctionRatingsSchema = z.array(z.object({
  criterionId: idSchema,
  rating: z.number().int().min(0).max(4),
  observation: z.string().trim().max(2000).nullable().optional(),
}).strict()).min(1).max(20);
type Tx = Prisma.TransactionClient;

async function lock(tx: Tx, table: "InterviewSession" | "InterviewEvaluation" | "InterviewCalibrationCase", id: string) {
  if (table === "InterviewSession") await tx.$queryRaw`SELECT "id" FROM "InterviewSession" WHERE "id" = ${id} FOR UPDATE`;
  else if (table === "InterviewEvaluation") await tx.$queryRaw`SELECT "id" FROM "InterviewEvaluation" WHERE "id" = ${id} FOR UPDATE`;
  else await tx.$queryRaw`SELECT "id" FROM "InterviewCalibrationCase" WHERE "id" = ${id} FOR UPDATE`;
}

async function lockActiveActor(tx: Tx, id: string, requiredRole?: "ADMIN" | "CANDIDATE") {
  await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${id} FOR UPDATE`;
  const user = await tx.user.findUnique({ where: { id }, select: { active: true, roles: { select: { role: true } } } });
  if (!user?.active || (requiredRole && !user.roles.some(({ role }) => role === requiredRole))) throw new AccessError();
}

export async function declareInterviewConflict(userId: string, sessionId: string, explanation: unknown) {
  const id = idSchema.parse(sessionId);
  const note = z.string().trim().min(10).max(1000).parse(explanation);
  const target = await db.interviewSession.findUnique({ where: { id }, select: { interviewerId: true } });
  if (!target) throw new AccessError();
  return db.$transaction(async (tx) => {
    await lockActiveActor(tx, userId);
    await lock(tx, "InterviewSession", id);
    const session = await tx.interviewSession.findUnique({ where: { id }, select: { interviewerId: true, status: true } });
    if (!session || session.interviewerId !== userId || session.status !== "SCHEDULED") throw new AccessError();
    const existing = await tx.interviewConflict.findFirst({ where: { sessionId: id, declarerId: userId, status: "OPEN" }, select: { id: true } });
    if (existing) throw new InterviewInputError("A conflict declaration is already awaiting review.");
    const declaration = await tx.interviewConflict.create({ data: { sessionId: id, declarerId: userId, explanation: note } });
    await tx.auditEvent.create({ data: { actorId: userId, action: "INTERVIEW_CONFLICT_DECLARED", targetId: id, detail: "Private conflict declaration submitted for operator review" } });
    return { id: declaration.id };
  });
}

export async function pendingInterviewConflicts(userId: string) {
  await requireRole(userId, "ADMIN");
  return db.interviewConflict.findMany({
    where: { status: "OPEN" }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: 100,
    select: { id: true, explanation: true, createdAt: true, declarer: { select: { name: true } }, session: { select: { id: true, startsAt: true, candidate: { select: { name: true } }, domain: { select: { name: true } } } } },
  });
}

export async function resolveInterviewConflict(userId: string, conflictId: string, disposition: "CLEARED" | "RECUSED", reviewNote: unknown) {
  await requireRole(userId, "ADMIN");
  const id = idSchema.parse(conflictId);
  const note = z.string().trim().min(5).max(1000).parse(reviewNote);
  return db.$transaction(async (tx) => {
    await lockActiveActor(tx, userId, "ADMIN");
    const conflict = await tx.interviewConflict.findUnique({ where: { id }, select: { sessionId: true, status: true, declarerId: true } });
    if (!conflict) throw new AccessError();
    await lock(tx, "InterviewSession", conflict.sessionId);
    const session = await tx.interviewSession.findUnique({ where: { id: conflict.sessionId }, select: { status: true, availabilityId: true } });
    if (!session || conflict.status !== "OPEN" || session.status !== "SCHEDULED") throw new AccessError();
    const [clock] = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
    await tx.interviewConflict.update({ where: { id }, data: { status: disposition, blocking: disposition === "RECUSED", reviewedById: userId, reviewNote: note, reviewedAt: clock.now } });
    if (disposition === "RECUSED") {
      await tx.interviewSession.update({ where: { id: conflict.sessionId }, data: { status: "REASSIGNMENT_REQUIRED", meetingUrl: null } });
      if (session.availabilityId) await tx.interviewAvailability.updateMany({ where: { id: session.availabilityId, status: "BOOKED" }, data: { status: "CANCELLED" } });
      await enqueueInterviewNotification(tx, conflict.sessionId, "REASSIGNMENT_REQUIRED", id);
    }
    await tx.auditEvent.create({ data: { actorId: userId, action: `INTERVIEW_CONFLICT_${disposition}`, targetId: conflict.sessionId, detail: `Operator recorded ${disposition}; private review note retained` } });
  });
}

export async function correctInterviewEvaluation(userId: string, sourceEvaluationId: string, reason: unknown, inputRatings: unknown) {
  await requireRole(userId, "ADMIN");
  const sourceId = idSchema.parse(sourceEvaluationId);
  const correctionReason = z.string().trim().min(10).max(1000).parse(reason);
  const ratings = correctionRatingsSchema.parse(inputRatings);
  if (new Set(ratings.map(({ criterionId }) => criterionId)).size !== ratings.length) throw new InterviewInputError("Each criterion can be corrected only once.");
  return db.$transaction(async (tx) => {
    await lockActiveActor(tx, userId, "ADMIN");
    await lock(tx, "InterviewEvaluation", sourceId);
    const source = await tx.interviewEvaluation.findUnique({
      where: { id: sourceId },
      select: { id: true, sessionId: true, rubricVersionId: true, evaluatorId: true, revision: true, status: true, ratings: { select: { criterionId: true, rating: true, observation: true, criterion: { select: { weight: true } } } } },
    });
    if (!source || source.status !== "PUBLISHED") throw new AccessError();
    await lock(tx, "InterviewSession", source.sessionId);
    const newer = await tx.interviewEvaluation.findFirst({
      where: { sessionId: source.sessionId, status: "PUBLISHED", revision: { gt: source.revision } },
      select: { id: true },
    });
    if (newer) throw new InterviewInputError("Only the latest published revision can be corrected.");
    const pendingCorrection = await tx.interviewEvaluation.findFirst({ where: { correctsEvaluationId: source.id, status: "SUBMITTED" }, select: { id: true } });
    if (pendingCorrection) throw new InterviewInputError("A correction for this revision is already awaiting review.");
    const conflict = await tx.interviewConflict.findFirst({ where: { sessionId: source.sessionId, declarerId: source.evaluatorId, blocking: true }, select: { id: true } });
    if (conflict) throw new InterviewInputError("Resolve the evaluator conflict before correcting or publishing this evaluation.");
    const expected = new Set(source.ratings.map(({ criterionId }) => criterionId));
    if (ratings.length !== expected.size || ratings.some(({ criterionId }) => !expected.has(criterionId))) throw new InterviewInputError("Provide one rating for every criterion.");
    const weights = new Map(source.ratings.map(({ criterionId, criterion }) => [criterionId, criterion.weight]));
    const score = Math.round(ratings.reduce((total, item) => total + (weights.get(item.criterionId)! * item.rating) / 4, 0) * 100) / 100;
    const nextRevision = await tx.interviewEvaluation.aggregate({ where: { sessionId: source.sessionId, rubricVersionId: source.rubricVersionId }, _max: { revision: true } });
    const revision = (nextRevision._max.revision ?? source.revision) + 1;
    const [clock] = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
    const corrected = await tx.interviewEvaluation.create({
      data: {
        sessionId: source.sessionId, rubricVersionId: source.rubricVersionId, evaluatorId: source.evaluatorId,
        revision, correctsEvaluationId: source.id, correctedById: userId, correctionReason,
        status: "DRAFT",
      }, select: { id: true },
    });
    for (const item of ratings) {
      await tx.interviewEvaluationRating.create({
        data: {
          evaluationId: corrected.id,
          rubricVersionId: source.rubricVersionId,
          criterionId: item.criterionId,
          rating: item.rating,
          observation: item.observation?.trim() || null,
        },
      });
    }
    await tx.interviewEvaluation.update({ where: { id: corrected.id }, data: { status: "SUBMITTED", score, submittedAt: clock.now } });
    await tx.auditEvent.create({ data: { actorId: userId, action: "INTERVIEW_EVALUATION_CORRECTED", targetId: corrected.id, detail: `Created revision ${revision} from ${source.id}; reason recorded privately` } });
    return { id: corrected.id, revision };
  });
}

export async function candidateInterviewSharing(userId: string, page = 1) {
  await requireRole(userId, "CANDIDATE");
  const current = z.number().int().min(1).max(10000).parse(page);
  const size = 20;
  const [organizations, grants] = await Promise.all([
    db.organization.findMany({ where: { active: true }, orderBy: [{ name: "asc" }, { id: "asc" }], take: 100, select: { id: true, name: true } }),
    db.interviewEvaluationShare.findMany({
      where: { candidateId: userId, revokedAt: null },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (current - 1) * size, take: size + 1,
      select: {
        id: true, displayName: true, createdAt: true,
        organization: { select: { name: true } },
        evaluation: { select: { revision: true } },
      },
    }),
  ]);
  return { organizations, grants: grants.slice(0, size), page: current, hasMore: grants.length > size };
}

export async function revokeInterviewGrant(userId: string, grantId: string) {
  const id = idSchema.parse(grantId);
  await db.$transaction(async (tx) => {
    await lockActiveActor(tx, userId, "CANDIDATE");
    const [clock] = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
    const result = await tx.interviewEvaluationShare.updateMany({
      where: { id, candidateId: userId, revokedAt: null },
      data: { revokedAt: clock.now, listedAt:null,listingHeadline:null,listingProject:null,listingQuote:null,listingTranscript:Prisma.DbNull,listingQuizGrants:[] },
    });
    if (!result.count) throw new AccessError();
    await tx.auditEvent.create({
      data: { actorId: userId, action: "INTERVIEW_EVALUATION_SHARE_REVOKED", targetId: id, detail: "Candidate revoked the selected interview grant" },
    });
  });
}

export async function publishedEvaluationsForCorrection(userId: string) {
  await requireRole(userId, "ADMIN");
  const published = await db.interviewEvaluation.findMany({
    where: {
      status: "PUBLISHED",
      session: { is: {
        conflicts: { none: { blocking: true } },
        evaluations: { none: { status: "SUBMITTED" } },
      } },
    },
    orderBy: [{ publishedAt: "desc" }, { id: "asc" }], take: 100,
    select: {
      id: true, sessionId: true, revision: true, score: true, publishedAt: true,
      session: { select: { startsAt: true, candidate: { select: { name: true } }, domain: { select: { name: true } } } },
      rubricVersion: { select: { number: true, rubric: { select: { title: true } } } },
      ratings: {
        orderBy: { criterion: { position: "asc" } },
        select: {
          criterionId: true, rating: true, observation: true,
          criterion: { select: {
            title: true, weight: true, anchor0: true, anchor1: true, anchor2: true, anchor3: true, anchor4: true,
          } },
        },
      },
    },
  });
  const latest = new Map<string, (typeof published)[number]>();
  for (const item of published) {
    const current = latest.get(item.sessionId);
    if (!current || item.revision > current.revision) latest.set(item.sessionId, item);
  }
  return [...latest.values()];
}

export async function setInterviewEvaluationShare(userId: string, evaluationId: string, organizationId: string, displayName: unknown) {
  await requireRole(userId, "CANDIDATE");
  const id = idSchema.parse(evaluationId);
  const organization = idSchema.parse(organizationId);
  const name = z.string().trim().min(2).max(100).parse(displayName);
  return db.$transaction(async (tx) => {
    await lockActiveActor(tx, userId, "CANDIDATE");
    await lock(tx, "InterviewEvaluation", id);
    const evaluation = await tx.interviewEvaluation.findFirst({ where: { id, status: "PUBLISHED", session: { is: { candidateId: userId } } }, select: { sessionId: true, evaluatorId: true, revision: true } });
    if (!evaluation || !(await tx.organization.findFirst({ where: { id: organization, active: true }, select: { id: true } }))) throw new AccessError();
    await lock(tx, "InterviewSession", evaluation.sessionId);
    const newerPublished = await tx.interviewEvaluation.findFirst({ where: { sessionId: evaluation.sessionId, status: "PUBLISHED", revision: { gt: evaluation.revision } }, select: { id: true } });
    if (newerPublished) throw new InterviewInputError("Only the latest published evaluation revision can receive a new share grant.");
    const conflict = await tx.interviewConflict.findFirst({ where: { sessionId: evaluation.sessionId, declarerId: evaluation.evaluatorId, blocking: true }, select: { id: true } });
    if (conflict) throw new InterviewInputError("This evaluation cannot be shared while its reviewer conflict is unresolved.");
    const current = await tx.interviewEvaluationShare.findFirst({ where: { evaluationId: id, organizationId: organization, candidateId: userId, revokedAt: null }, select: { id: true } });
    if (!current) await tx.interviewEvaluationShare.create({ data: { evaluationId: id, organizationId: organization, candidateId: userId, grantedById: userId, displayName: name } });
    else await tx.interviewEvaluationShare.update({ where: { id: current.id }, data: { displayName: name } });
    await tx.auditEvent.create({ data: { actorId: userId, action: "INTERVIEW_EVALUATION_SHARE_GRANTED", targetId: id, detail: `${organization}; revision-specific consent` } });
  });
}

export async function employerInterviewEvaluations(userId: string,filter:EvidenceFilter={},page=1) {
  await requireRole(userId,"EMPLOYER");
  if(filter.kind==="quiz") return [];
  return db.interviewEvaluationShare.findMany({
    where: {
      // Listed shares appear on the leaderboard; show each candidate once.
      organization:membership(userId),revokedAt:null,listedAt:null,
      ...(filter.saved ? {shortlistedAt:{not:null}} : {}),
      evaluation: {...publishedEvaluation,rubricVersionId:filter.version,
        session:{...publishedEvaluation.session,domainId:filter.domain}},
    },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: 21, skip: (page-1)*20,
    select: {
      id: true, displayName: true, createdAt: true, organization: { select: { name: true } },
      reviewStartedAt:true,shortlistedAt:true,contactStatus:true,
      evaluation: {
        select: {
          id: true, revision: true, score: true, publishedAt: true,rubricVersionId:true,
          session: { select: { startsAt: true, domain: { select: { name: true } } } },
          rubricVersion: { select: { number: true, rubric: { select: { title: true } } } },
          ratings: { orderBy: { criterion: { position: "asc" } }, select: { rating: true, criterion: { select: { title: true, description: true, weight: true, anchor0: true, anchor1: true, anchor2: true, anchor3: true, anchor4: true } } } },
        },
      },
    },
  });
}

export async function createCalibrationCase(userId: string, rubricVersionId: string, title: unknown, scenario: unknown) {
  await requireRole(userId, "ADMIN");
  const versionId = idSchema.parse(rubricVersionId);
  const caseTitle = z.string().trim().min(2).max(100).parse(title);
  const caseScenario = z.string().trim().min(20).max(3000).parse(scenario);
  return db.$transaction(async (tx) => {
    await lockActiveActor(tx, userId, "ADMIN");
    const version = await tx.interviewRubricVersion.findFirst({ where: { id: versionId, status: "PUBLISHED" }, select: { id: true } });
    if (!version) throw new AccessError();
    return tx.interviewCalibrationCase.create({ data: { rubricVersionId: versionId, createdById: userId, title: caseTitle, scenario: caseScenario }, select: { id: true } });
  });
}

export async function eligibleCalibrationCases(userId: string) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { active: true } });
  if (!user?.active) throw new AccessError();
  const approvals = await db.interviewerApplication.findMany({ where: { userId, status: "APPROVED" }, select: { domainId: true } });
  const domainIds = approvals.map(({ domainId }) => domainId);
  if (!domainIds.length) return [];
  return db.interviewCalibrationCase.findMany({
    where: { active: true, rubricVersion: { rubric: { domainId: { in: domainIds } } }, reviews: { none: { reviewerId: userId } } },
    take: 100,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      title: true,
      scenario: true,
      rubricVersion: {
        select: {
          id: true,
          number: true,
          rubric: { select: { title: true, domainId: true, domain: { select: { name: true } } } },
          criteria: {
            orderBy: { position: "asc" },
            select: { id: true, title: true, description: true, weight: true, anchor0: true, anchor1: true, anchor2: true, anchor3: true, anchor4: true },
          },
        },
      },
    },
  });
}

export async function submitCalibrationReview(userId: string, caseId: string, inputRatings: unknown) {
  const id = idSchema.parse(caseId);
  const ratings = calibrationRatingsSchema.parse(inputRatings);
  if (new Set(ratings.map(({ criterionId }) => criterionId)).size !== ratings.length) throw new InterviewInputError("Each calibration criterion can be rated once.");
  return db.$transaction(async (tx) => {
    await lockActiveActor(tx, userId);
    await lock(tx, "InterviewCalibrationCase", id);
    const target = await tx.interviewCalibrationCase.findUnique({ where: { id }, select: { active: true, rubricVersionId: true, rubricVersion: { select: { rubric: { select: { domainId: true } }, criteria: { select: { id: true } } } } } });
    if (!target?.active) throw new AccessError();
    const approval = await tx.interviewerApplication.findUnique({ where: { userId_domainId: { userId, domainId: target.rubricVersion.rubric.domainId } }, select: { id: true, status: true } });
    if (!approval || approval.status !== "APPROVED") throw new AccessError("Domain approval required");
    await tx.$queryRaw`SELECT "id" FROM "InterviewerApplication" WHERE "id" = ${approval.id} FOR UPDATE`;
    const currentApproval = await tx.interviewerApplication.findUnique({ where: { id: approval.id }, select: { status: true } });
    if (currentApproval?.status !== "APPROVED") throw new AccessError("Domain approval required");
    const expected = new Set(target.rubricVersion.criteria.map(({ id: criterionId }) => criterionId));
    if (ratings.length !== expected.size || ratings.some(({ criterionId }) => !expected.has(criterionId))) throw new InterviewInputError("Rate every calibration criterion exactly once.");
    const review = await tx.interviewCalibrationReview.create({ data: { caseId: id, reviewerId: userId, ratings: { create: ratings } }, select: { id: true } });
    const [clock] = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
    await tx.interviewCalibrationReview.update({ where: { id: review.id }, data: { status: "SUBMITTED", submittedAt: clock.now } });
    await tx.auditEvent.create({ data: { actorId: userId, action: "INTERVIEW_CALIBRATION_SUBMITTED", targetId: review.id, detail: "Submitted independent synthetic calibration ratings" } });
    return review;
  });
}

export async function adminCalibrationCases(userId: string) {
  await requireRole(userId, "ADMIN");
  const cases = await db.interviewCalibrationCase.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: 100,
    select: {
      id: true, title: true, active: true, createdAt: true,
      rubricVersion: { select: {
        number: true, rubric: { select: { title: true, domain: { select: { name: true } } } },
        criteria: { orderBy: { position: "asc" }, select: { id: true, title: true } },
      } },
      reviews: { where: { status: "SUBMITTED" }, select: { ratings: { select: { criterionId: true, rating: true } } } },
    },
  });
  return cases.map(({ reviews, rubricVersion: { criteria, ...rubricVersion }, ...item }) => ({
    ...item, rubricVersion, ...calibrationSummary(criteria, reviews),
  }));
}

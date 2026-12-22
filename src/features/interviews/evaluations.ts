import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { AccessError, requireRole } from "@/features/identity/service";
import { InterviewInputError } from "./service";
import { closeOverdueInterviews } from "./auto-close";

const LIST_LIMIT = 100;
const ratingsSchema = z.array(z.object({
  criterionId: z.string().trim().min(1).max(128),
  rating: z.number().int().min(0).max(4),
  observation: z.string().trim().max(2000).optional(),
}).strict()).min(1).max(20);

type Transaction = Prisma.TransactionClient;

async function lockUsers(tx: Transaction, userIds: string[]) {
  for (const id of [...new Set(userIds)].sort()) {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${id} FOR UPDATE`;
  }
}

async function activeUser(tx: Transaction, userId: string) {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { id: true, active: true, roles: { select: { role: true } } },
  });
  if (!user?.active) throw new AccessError();
  return user;
}

async function approvedForDomain(tx: Transaction, userId: string, domainId: string) {
  const application = await tx.interviewerApplication.findUnique({
    where: { userId_domainId: { userId, domainId } },
    select: { id: true },
  });
  if (!application) throw new AccessError("Domain approval required");
  await tx.$queryRaw`SELECT "id" FROM "InterviewerApplication" WHERE "id" = ${application.id} FOR UPDATE`;
  const current = await tx.interviewerApplication.findUnique({ where: { id: application.id }, select: { status: true } });
  if (current?.status !== "APPROVED") throw new AccessError("Domain approval required");
}

export async function eligibleInterviewEvaluations(userId: string) {
  await closeOverdueInterviews();
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { active: true },
  });
  if (!user?.active) throw new AccessError();
  const approvals = await db.interviewerApplication.findMany({
    where: { userId, status: "APPROVED" },
    select: { domainId: true },
  });
  if (!approvals.length) return [];
  const domains = [...new Set(approvals.map(({ domainId }) => domainId))];
  const [sessions, rubrics] = await Promise.all([
    db.interviewSession.findMany({
      where: {
        interviewerId: userId,
        domainId: { in: domains },
        status: "COMPLETED",
        evaluations: { none: { evaluatorId: userId, status: { in: ["SUBMITTED", "PUBLISHED"] } } },
      },
      orderBy: [{ startsAt: "desc" }, { id: "asc" }],
      take: LIST_LIMIT,
      select: {
        id: true,
        startsAt: true,
        domainId: true,
        domain: { select: { name: true } },
        candidate: { select: { name: true } },
      },
    }),
    db.interviewRubricVersion.findMany({
      where: { status: "PUBLISHED", rubric: { domainId: { in: domains } } },
      orderBy: [{ rubric: { title: "asc" } }, { number: "desc" }],
      select: {
        id: true,
        number: true,
        rubric: { select: { id: true, title: true, domainId: true } },
        criteria: {
          orderBy: { position: "asc" },
          select: { id: true, position: true, title: true, description: true, weight: true, anchor0: true, anchor1: true, anchor2: true, anchor3: true, anchor4: true },
        },
      },
    }),
  ]);
  const latestPublishedByRubric = new Map<string, (typeof rubrics)[number]>();
  for (const version of rubrics) {
    if (!latestPublishedByRubric.has(version.rubric.id)) {
      latestPublishedByRubric.set(version.rubric.id, version);
    }
  }
  return sessions.map((session) => ({
    ...session,
    rubricOptions: [...latestPublishedByRubric.values()].filter(({ rubric }) => rubric.domainId === session.domainId),
  })).filter((session) => session.rubricOptions.length > 0);
}

export async function submitInterviewEvaluation(
  userId: string,
  sessionId: string,
  rubricVersionId: string,
  inputRatings: unknown,
) {
  const id = z.string().trim().min(1).max(128).parse(sessionId);
  const versionId = z.string().trim().min(1).max(128).parse(rubricVersionId);
  const ratings = ratingsSchema.parse(inputRatings);
  const uniqueIds = new Set(ratings.map(({ criterionId }) => criterionId));
  if (uniqueIds.size !== ratings.length) throw new InterviewInputError("Each rubric criterion can be rated only once.");
  const target = await db.interviewSession.findUnique({
    where: { id },
    select: { candidateId: true, interviewerId: true },
  });
  if (!target) throw new AccessError();

  return db.$transaction(async (tx) => {
    await lockUsers(tx, [userId, target.candidateId, target.interviewerId]);
    const evaluator = await activeUser(tx, userId);
    const session = await tx.interviewSession.findUnique({
      where: { id },
      select: { id: true, candidateId: true, interviewerId: true, domainId: true, status: true },
    });
    await tx.$queryRaw`SELECT "id" FROM "InterviewSession" WHERE "id" = ${id} FOR UPDATE`;
    const lockedSession = await tx.interviewSession.findUnique({
      where: { id },
      select: { id: true, candidateId: true, interviewerId: true, domainId: true, status: true },
    });
    if (!session || !lockedSession || lockedSession.interviewerId !== userId || lockedSession.status !== "COMPLETED") throw new AccessError();
    if (!evaluator.roles.some(({ role }) => role === "CANDIDATE")) throw new AccessError();
    await approvedForDomain(tx, userId, lockedSession.domainId);

    const versionTarget = await tx.interviewRubricVersion.findUnique({
      where: { id: versionId },
      select: { rubricId: true },
    });
    if (!versionTarget) throw new AccessError();
    await tx.$queryRaw`SELECT "id" FROM "InterviewRubric" WHERE "id" = ${versionTarget.rubricId} FOR UPDATE`;
    const version = await tx.interviewRubricVersion.findUnique({
      where: { id: versionId },
      select: { id: true, number: true, status: true, rubricId: true, rubric: { select: { domainId: true } }, criteria: { orderBy: { position: "asc" }, select: { id: true, weight: true } } },
    });
    if (!version || version.status !== "PUBLISHED" || version.rubric.domainId !== lockedSession.domainId) throw new AccessError();
    const latestPublished = await tx.interviewRubricVersion.findFirst({
      where: { rubricId: version.rubricId, status: "PUBLISHED" },
      orderBy: { number: "desc" },
      select: { id: true },
    });
    if (latestPublished?.id !== version.id) {
      throw new InterviewInputError("Choose the latest published rubric version.");
    }
    const expectedIds = new Set(version.criteria.map(({ id: criterionId }) => criterionId));
    if (expectedIds.size !== ratings.length || ratings.some(({ criterionId }) => !expectedIds.has(criterionId))) {
      throw new InterviewInputError("Rate every criterion in this published rubric exactly once.");
    }
    const existing = await tx.interviewEvaluation.findFirst({
      where: { sessionId: id, status: { in: ["SUBMITTED", "PUBLISHED"] } },
      select: { id: true },
    });
    if (existing) throw new InterviewInputError("An evaluation for this interview has already been submitted.");

    const criterionWeights = new Map(version.criteria.map(({ id: criterionId, weight }) => [criterionId, weight]));
    const weighted = ratings.reduce((total, response) => total + (criterionWeights.get(response.criterionId)! * response.rating) / 4, 0);
    const score = Math.round(weighted * 100) / 100;
    const evaluation = await tx.interviewEvaluation.create({
      data: { sessionId: id, rubricVersionId: versionId, evaluatorId: userId, revision: 1, status: "DRAFT" },
      select: { id: true },
    });
    for (const response of ratings) {
      await tx.interviewEvaluationRating.create({
        data: {
          evaluationId: evaluation.id,
          rubricVersionId: versionId,
          criterionId: response.criterionId,
          rating: response.rating,
          observation: response.observation?.trim() || null,
        },
      });
    }
    const [clock] = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
    await tx.interviewEvaluation.update({
      where: { id: evaluation.id },
      data: { status: "SUBMITTED", score, submittedAt: clock.now },
    });
    await tx.auditEvent.create({
      data: { actorId: userId, action: "INTERVIEW_EVALUATION_SUBMITTED", targetId: evaluation.id, detail: `Submitted revision 1 with weighted score ${score.toFixed(2)}` },
    });
    return { id: evaluation.id, status: "SUBMITTED" as const };
  });
}

export async function submittedInterviewEvaluations(userId: string) {
  await requireRole(userId, "ADMIN");
  const items = await db.interviewEvaluation.findMany({
    where: { status: "SUBMITTED" },
    orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
    take: LIST_LIMIT,
    select: {
      id: true,
      revision: true,
      correctionReason: true,
      correctsEvaluation: {
        select: {
          revision: true,
          ratings: { select: { criterionId: true, rating: true, observation: true } },
        },
      },
      score: true,
      submittedAt: true,
      session: {
        select: {
          startsAt: true,
          domain: { select: { name: true } },
          candidate: { select: { name: true } },
        },
      },
      rubricVersion: {
        select: { number: true, rubric: { select: { title: true } } },
      },
      ratings: {
        orderBy: { criterion: { position: "asc" } },
        select: { criterionId: true, rating: true, observation: true, criterion: { select: { title: true, weight: true, anchor0: true, anchor1: true, anchor2: true, anchor3: true, anchor4: true } } },
      },
    },
  });
  return items.map(({ correctsEvaluation, ratings, ...item }) => {
    const source = new Map(correctsEvaluation?.ratings.map((row) => [row.criterionId, row]));
    const reviewed = ratings.map((row) => {
      const prior = source.get(row.criterionId);
      const before = prior?.observation?.trim() || null;
      const observation = row.observation?.trim() || null;
      return {
        ...row,
        observation,
        previousRating: prior?.rating ?? null,
        observationChanged: Boolean(prior && before !== observation),
        previouslyObserved: Boolean(before),
      };
    });
    return {
      ...item,
      previousRevision: correctsEvaluation?.revision ?? null,
      observationCount: reviewed.filter((row) => row.observation).length,
      ratings: reviewed,
    };
  });
}

export async function publishInterviewEvaluation(userId: string, evaluationId: string) {
  await requireRole(userId, "ADMIN");
  const id = z.string().trim().min(1).max(128).parse(evaluationId);
  return db.$transaction(async (tx) => {
    await lockUsers(tx, [userId]);
    const admin = await activeUser(tx, userId);
    if (!admin.roles.some(({ role }) => role === "ADMIN")) throw new AccessError();
    await tx.$queryRaw`SELECT "id" FROM "InterviewEvaluation" WHERE "id" = ${id} FOR UPDATE`;
    const evaluation = await tx.interviewEvaluation.findUnique({ where: { id }, select: { id: true, status: true, revision: true, sessionId: true, evaluatorId: true, correctsEvaluationId: true } });
    if (!evaluation || evaluation.status !== "SUBMITTED") throw new AccessError();
    await tx.$queryRaw`SELECT "id" FROM "InterviewSession" WHERE "id" = ${evaluation.sessionId} FOR UPDATE`;
    const conflict = await tx.interviewConflict.findFirst({ where: { sessionId: evaluation.sessionId, declarerId: evaluation.evaluatorId, blocking: true }, select: { id: true } });
    if (conflict) throw new InterviewInputError("Resolve the evaluator conflict before publishing this evaluation.");
    const latest = await tx.interviewEvaluation.findFirst({
      where: { sessionId: evaluation.sessionId, status: "PUBLISHED" },
      orderBy: { revision: "desc" }, select: { id: true },
    });
    if ((latest?.id ?? null) !== evaluation.correctsEvaluationId) {
      throw new InterviewInputError("The published interview evaluation has changed. Review the latest revision.");
    }
    const [clock] = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
    await tx.interviewEvaluation.update({ where: { id }, data: { status: "PUBLISHED", publishedAt: clock.now } });
    if (evaluation.correctsEvaluationId) {
      const revoked = await tx.interviewEvaluationShare.updateMany({
        where: { evaluationId: evaluation.correctsEvaluationId, revokedAt: null },
        data: { revokedAt: clock.now },
      });
      if (revoked.count > 0) {
        await tx.auditEvent.create({
          data: { actorId: userId, action: "INTERVIEW_EVALUATION_PRIOR_SHARES_REVOKED", targetId: evaluation.correctsEvaluationId, detail: `Revoked ${revoked.count} share grant(s) when correction revision ${evaluation.revision} was published` },
        });
      }
    }
    await tx.auditEvent.create({
      data: { actorId: userId, action: "INTERVIEW_EVALUATION_PUBLISHED", targetId: id, detail: `Published revision ${evaluation.revision} for candidate review` },
    });
  });
}

export async function candidatePublishedInterviewEvaluations(userId: string) {
  const candidate = await db.user.findUnique({
    where: { id: userId },
    select: { active: true, roles: { select: { role: true } } },
  });
  if (!candidate?.active || !candidate.roles.some(({ role }) => role === "CANDIDATE")) throw new AccessError();
  const published = await db.interviewEvaluation.findMany({
      where: { status: "PUBLISHED", session: { is: { candidateId: userId, conflicts: { none: { blocking: true } } } } },
    orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
    take: LIST_LIMIT,
    select: {
      id: true,
      sessionId: true,
      revision: true,
      score: true,
      publishedAt: true,
      session: { select: { startsAt: true, domain: { select: { name: true } } } },
      rubricVersion: { select: { number: true, rubric: { select: { title: true } } } },
      ratings: {
        orderBy: { criterion: { position: "asc" } },
        select: {
          rating: true,
          observation: true,
          criterion: { select: { title: true, description: true, weight: true, anchor0: true, anchor1: true, anchor2: true, anchor3: true, anchor4: true } },
        },
      },
    },
  });
  const latestBySession = new Map<string, (typeof published)[number]>();
  for (const item of published) {
    const current = latestBySession.get(item.sessionId);
    if (!current || item.revision > current.revision) latestBySession.set(item.sessionId, item);
  }
  return [...latestBySession.values()];
}

export async function interviewerEvaluationHistory(userId: string) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { active: true } });
  if (!user?.active) throw new AccessError();
  return db.interviewEvaluation.findMany({
    where: { evaluatorId: userId, status: { in: ["SUBMITTED", "PUBLISHED"] } },
    orderBy: [{ submittedAt: "desc" }, { id: "asc" }],
    take: LIST_LIMIT,
    select: {
      id: true,
      status: true,
      score: true,
      submittedAt: true,
      session: { select: { domain: { select: { name: true } }, candidate: { select: { name: true } } } },
      rubricVersion: { select: { number: true, rubric: { select: { title: true } } } },
    },
  });
}

import { db } from "@/lib/db";
import { requireRole, AccessError } from "@/features/identity/service";
import { scoreQuiz } from "./scoring";
import { z } from "zod";
import { addUtcCalendarMonths } from "@/lib/calendar";

export async function startAttempt(userId: string, versionId: string) {
  await requireRole(userId, "CANDIDATE");
  const version = await db.assessmentVersion.findFirst({
    where: { id: versionId, status: "PUBLISHED" },
  });
  if (!version) throw new AccessError();
  const [clock] = await db.$queryRaw<
    { now: Date }[]
  >`SELECT clock_timestamp() as now`;
  const where = { userId_versionId: { userId, versionId } };
  try {
    return await db.attempt.upsert({
      where,
      update: {},
      create: {
        userId,
        versionId,
        startedAt: clock.now,
        deadline: new Date(
          clock.now.getTime() + version.timeLimitMinutes * 60000,
        ),
      },
    });
  } catch (error) {
    // A concurrent start created the attempt first: return that one.
    if ((error as { code?: string }).code === "P2002")
      return db.attempt.findUniqueOrThrow({ where });
    throw error;
  }
}

// Every read/mutation of an attempt serializes against the same row, including expiry.
export async function operateAttempt(
  userId: string,
  id: string,
  operation: "read" | "save" | "submit",
  input?: unknown,
) {
  await requireRole(userId, "CANDIDATE");
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Attempt" WHERE id = ${id} FOR UPDATE`;
    // Read relations one at a time: sibling includes are fetched concurrently
    // on the transaction's single connection, which pg deprecates.
    const row = await tx.attempt.findUnique({ where: { id } });
    if (!row || row.userId !== userId) throw new AccessError();
    const answerRows = await tx.attemptAnswer.findMany({ where: { attemptId: id } });
    const existingResult = await tx.result.findUnique({ where: { attemptId: id } });
    const versionRow = await tx.assessmentVersion.findUniqueOrThrow({ where: { id: row.versionId } });
    const assessment = await tx.assessment.findUniqueOrThrow({ where: { id: versionRow.assessmentId } });
    const questions = await tx.question.findMany({
      where: { versionId: row.versionId },
      orderBy: { position: "asc" },
      include: { options: { orderBy: { position: "asc" } } },
    });
    const attempt = {
      ...row,
      answers: answerRows,
      result: existingResult,
      version: { ...versionRow, assessment, questions },
    };
    const [clock] = await tx.$queryRaw<
      { now: Date }[]
    >`SELECT clock_timestamp() as now`;
    const expired = clock.now >= attempt.deadline;
    const answers = Object.fromEntries(
      attempt.answers.map((a) => [a.questionId, a.optionId]),
    );
    let result = attempt.result;
    if (!result && (expired || operation === "submit")) {
      const scored = scoreQuiz(attempt.version.questions, answers);
      result = await tx.result.create({
        data: {
          attemptId: id,
          ...scored,
          createdAt: clock.now,
          sharingExpiresAt: addUtcCalendarMonths(clock.now, 6),
        },
      });
      await tx.attempt.update({
        where: { id },
        data: { submittedAt: clock.now },
      });
    }
    if (operation === "save" && !result) {
      const answer = z
        .object({ questionId: z.string(), optionId: z.string() })
        .parse(input);
      const q = attempt.version.questions.find(
        (q) => q.id === answer.questionId,
      );
      if (!q?.options.some((o) => o.id === answer.optionId))
        throw new AccessError("Invalid answer");
      const saved = await tx.attemptAnswer.upsert({
        where: {
          attemptId_questionId: {
            attemptId: id,
            questionId: answer.questionId,
          },
        },
        create: { attemptId: id, ...answer },
        update: { optionId: answer.optionId },
      });
      answers[saved.questionId] = saved.optionId;
    }
    // Explicit public shape: correct flags never leave this service.
    return {
      id,
      title: attempt.version.assessment.title,
      version: attempt.version.number,
      deadline: attempt.deadline.toISOString(),
      serverNow: clock.now.toISOString(),
      resultId: result?.id ?? null,
      rejectedEdit: operation === "save" && !!result,
      answers,
      questions: attempt.version.questions.map((q) => ({
        id: q.id,
        text: q.text,
        topic: q.topic,
        options: q.options.map((o) => ({ id: o.id, text: o.text })),
      })),
    };
  });
}
export async function candidateDashboard(
  userId: string,
  page = 1,
  catalogVersionIds: string[] = [],
) {
  await requireRole(userId, "CANDIDATE");
  // Finalize expired saved answers when the candidate returns to their workspace.
  const open = await db.attempt.findMany({
    where: { userId, submittedAt: null },
    select: { id: true },
  });
  for (const attempt of open) await operateAttempt(userId, attempt.id, "read");
  // Sibling relations in one query are fetched concurrently on the
  // transaction's single connection, which pg deprecates. Read the page twice
  // in the same snapshot, one relation each, and merge by attempt.
  const pageArgs = {
    where: { userId },
    orderBy: [{ startedAt: "desc" as const }, { id: "desc" as const }],
    take: 20,
    skip: (page - 1) * 20,
  };
  const [pageAttempts, pageResults, completedCount, inProgressCount, catalogAttempts] =
    await db.$transaction(
      [
        db.attempt.findMany({
          ...pageArgs,
          include: {
            version: {
              include: {
                assessment: { include: { domain: { select: { name: true } } } },
              },
            },
          },
        }),
        db.attempt.findMany({ ...pageArgs, select: { id: true, result: true } }),
        db.attempt.count({ where: { userId, result: { isNot: null } } }),
        db.attempt.count({ where: { userId, result: { is: null } } }),
        db.attempt.findMany({
          where: { userId, versionId: { in: catalogVersionIds } },
          select: {
            id: true,
            versionId: true,
            result: { select: { id: true, percentage: true } },
          },
        }),
      ],
      { isolationLevel: "RepeatableRead" },
    );
  const results = new Map(pageResults.map((row) => [row.id, row.result]));
  const attempts = pageAttempts.map((attempt) => ({
    ...attempt,
    result: results.get(attempt.id) ?? null,
  }));
  return {
    attempts,
    completedCount,
    inProgressCount,
    attemptStatuses: catalogAttempts.map((a) => ({
      versionId: a.versionId,
      attemptId: a.id,
      resultId: a.result?.id ?? null,
      percentage: a.result?.percentage ?? null,
    })),
  };
}

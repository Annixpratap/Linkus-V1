import { db } from "@/lib/db";
import { requireRole, AccessError } from "@/features/identity/service";
import { scoreQuiz } from "./scoring";
import { z } from "zod";

export async function startAttempt(userId: string, versionId: string) {
  await requireRole(userId, "CANDIDATE");
  const version = await db.assessmentVersion.findFirst({
    where: { id: versionId, status: "PUBLISHED" },
  });
  if (!version) throw new AccessError();
  const [clock] = await db.$queryRaw<
    { now: Date }[]
  >`SELECT clock_timestamp() as now`;
  return db.attempt.upsert({
    where: { userId_versionId: { userId, versionId } },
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
    const attempt = await tx.attempt.findUnique({
      where: { id },
      include: {
        answers: true,
        result: true,
        version: {
          include: {
            assessment: true,
            questions: {
              orderBy: { position: "asc" },
              include: { options: { orderBy: { position: "asc" } } },
            },
          },
        },
      },
    });
    if (!attempt || attempt.userId !== userId) throw new AccessError();
    const [clock] = await tx.$queryRaw<
      { now: Date }[]
    >`SELECT clock_timestamp() as now`;
    const expired = clock.now >= attempt.deadline;
    let result = attempt.result;
    if (!result && (expired || operation === "submit")) {
      const scored = scoreQuiz(
        attempt.version.questions,
        Object.fromEntries(
          attempt.answers.map((a) => [a.questionId, a.optionId]),
        ),
      );
      result = await tx.result.create({ data: { attemptId: id, ...scored } });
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
      await tx.attemptAnswer.upsert({
        where: {
          attemptId_questionId: {
            attemptId: id,
            questionId: answer.questionId,
          },
        },
        create: { attemptId: id, ...answer },
        update: { optionId: answer.optionId },
      });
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
      answers: Object.fromEntries(
        attempt.answers.map((a) => [a.questionId, a.optionId]),
      ),
      questions: attempt.version.questions.map((q) => ({
        id: q.id,
        text: q.text,
        topic: q.topic,
        options: q.options.map((o) => ({ id: o.id, text: o.text })),
      })),
    };
  });
}
export async function candidateDashboard(userId: string, page = 1) {
  await requireRole(userId, "CANDIDATE");
  // Finalize expired saved answers when the candidate returns to their workspace.
  const open = await db.attempt.findMany({
    where: { userId, submittedAt: null },
    select: { id: true },
  });
  for (const attempt of open) await operateAttempt(userId, attempt.id, "read");
  return db.attempt.findMany({
    where: { userId },
    include: { result: true, version: { include: { assessment: true } } },
    orderBy: { startedAt: "desc" },
    take: 20,
    skip: (page - 1) * 20,
  });
}

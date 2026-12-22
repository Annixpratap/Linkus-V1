import { z } from "zod";
import { AccessError, requireRole } from "@/features/identity/service";
import { db } from "@/lib/db";
import { scenarios, coachReply, practiceCoverage } from "./coach";
import { modelCoach } from "./model";

export async function practiceProjects(userId: string) {
  await requireRole(userId, "CANDIDATE");
  return db.candidateProject.findMany({
    where: { profileId: userId },
    select: { title: true, description: true },
    orderBy: { position: "asc" },
    take: 5,
  });
}

export async function practiceTopics(userId: string) {
  await requireRole(userId, "CANDIDATE");
  const topics = await db.syllabusTopic.findMany({
    where: { id: { in: [...scenarios.keys()] } },
    select: {
      id: true,
      title: true,
      description: true,
      domain: { select: { id: true, name: true } },
    },
    orderBy: [{ domain: { name: "asc" } }, { title: "asc" }],
  });
  return topics.map((topic) => ({
    ...topic,
    question: scenarios.get(topic.id)!.question,
  }));
}

export async function practiceReply(userId: string, input: unknown) {
  await requireRole(userId, "CANDIDATE");
  const { topic, answer, previous, session } = z
    .object({
      topic: z.string().max(60),
      session: z.string().min(1).max(128).optional(),
      answer: z.string().trim().min(10).max(2400),
      previous: z.array(z.string().trim().min(1).max(350)).max(2).default([]),
    })
    .strict()
    .refine(({ answer, previous }) => {
      const turns = answer.split("\n\n");
      return (
        turns.length === previous.length + 1 &&
        turns.every(
          (turn) =>
            !/[\r\n]/.test(turn) &&
            turn.trim().length >= 10 &&
            turn.length <= 780,
        )
      );
    }, "Expected one answer per turn")
    .parse(input);
  const scenario = scenarios.get(topic);
  if (!scenario || !(await db.syllabusTopic.count({ where: { id: topic } })))
    throw new Error("Invalid topic");
  const answers = answer.split("\n\n");
  // Every later turn must extend the candidate's own saved session exactly.
  const saved = previous.length
    ? await db.practiceSession.findFirst({
        where: { id: session, userId, topicId: topic, completedAt: null, expiresAt: { gt: new Date() } },
        select: { id: true, turns: { orderBy: { position: "asc" }, select: { answer: true, next: true } } },
      })
    : null;
  if (
    previous.length &&
    (!saved ||
      saved.turns.length !== previous.length ||
      saved.turns.some((t, i) => t.answer !== answers[i] || t.next !== previous[i]))
  )
    throw new AccessError();
  const used = await db.$executeRaw`
    INSERT INTO "PracticeBudget" ("userId","day","used") VALUES (${userId},CURRENT_DATE,1)
    ON CONFLICT ("userId") DO UPDATE SET "day" = CURRENT_DATE,
      "used" = CASE WHEN "PracticeBudget"."day" = CURRENT_DATE THEN "PracticeBudget"."used" + 1 ELSE 1 END
    WHERE "PracticeBudget"."day" <> CURRENT_DATE OR "PracticeBudget"."used" < 30
  `;
  if (!used)
    return {
      error:
        "You have used today’s 30 practice replies. Try again after midnight UTC.",
    } as const;
  const feedback = await coachReply(scenario, answer, modelCoach(), previous);
  const position = previous.length;
  const last = position === 2;
  const rating = last ? practiceCoverage(scenario, answers, previous) : null;
  const id = await db.$transaction(async (tx) => {
    const id =
      saved?.id ??
      (await tx.practiceSession.create({
        data: {
          userId, topicId: topic, totalPoints: scenario.probes.length,
          expiresAt: new Date(Date.now() + RETENTION_DAYS * 86_400_000),
        },
        select: { id: true },
      })).id;
    await tx.practiceTurn.create({
      data: {
        sessionId: id, position,
        question: position ? previous[position - 1] : scenario.question,
        answer: answers[position], observation: feedback.observation, next: feedback.next,
      },
    });
    if (last) {
      const done = await tx.practiceSession.updateMany({
        where: { id, userId, completedAt: null },
        data: { completedAt: new Date(), coveredPoints: rating!.covered },
      });
      if (!done.count) throw new AccessError();
    }
    return id;
  });
  return { feedback, session: id, rating } as const;
}

export const RETENTION_DAYS = 90;

// The candidate's own history only. Expired sessions are removed on read.
export async function practiceHistory(userId: string) {
  await requireRole(userId, "CANDIDATE");
  await db.practiceSession.deleteMany({ where: { userId, expiresAt: { lte: new Date() } } });
  const sessions = await db.practiceSession.findMany({
    where: { userId, completedAt: { not: null } },
    orderBy: { startedAt: "desc" },
    take: 20,
    select: {
      id: true, topicId: true, startedAt: true, expiresAt: true, coveredPoints: true, totalPoints: true,
      turns: { orderBy: { position: "asc" }, select: { question: true, answer: true, observation: true, next: true } },
    },
  });
  return sessions.map((s) => ({ ...s, question: scenarios.get(s.topicId)?.question ?? "Retired scenario" }));
}

export async function deletePractice(userId: string, input: unknown) {
  await requireRole(userId, "CANDIDATE");
  const id = z.string().min(1).max(128).parse(input);
  const { count } = await db.practiceSession.deleteMany({ where: { id, userId } });
  if (!count) throw new AccessError();
}

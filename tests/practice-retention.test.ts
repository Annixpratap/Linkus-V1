import { expect, test } from "vitest";
import { db } from "../src/lib/db";
import { sweepExpiredPractice } from "../src/features/practice/retention";

test("the sweep removes expired practice for absent candidates and nothing else", async () => {
  if (new URL(process.env.DATABASE_URL!).pathname !== "/linkus_test")
    throw Error("Use isolated test database");
  const { id: userId } = await db.user.create({
    data: { name: "Synthetic absent candidate", email: crypto.randomUUID() + "@example.test" },
  });
  const minute = 60_000;
  const row = (offset: number, completed: boolean) => ({
    id: crypto.randomUUID(), userId, topicId: "data", totalPoints: 3, expiresAt: new Date(Date.now() + offset),
    ...(completed ? { completedAt: new Date(), coveredPoints: 1 } : {}),
  });
  // More than one batch, including unfinished sessions.
  const expired = Array.from({ length: 230 }, (_, i) => row(-minute, i % 2 === 0));
  const kept = row(minute, true);
  await db.practiceSession.createMany({ data: [...expired, kept] });
  await db.practiceTurn.createMany({ data: [expired[0], kept].map(({ id }) => ({
    sessionId: id, position: 0, question: "Synthetic question", answer: "Synthetic answer", observation: "Note", next: "Next",
  })) });

  // Concurrent sweeps neither fail nor remove a current session.
  await Promise.all([sweepExpiredPractice(), sweepExpiredPractice()]);
  await sweepExpiredPractice();
  expect(await db.practiceSession.findMany({ where: { userId }, select: { id: true } })).toEqual([{ id: kept.id }]);
  expect(await db.practiceTurn.findMany({ where: { sessionId: { in: [expired[0].id, kept.id] } }, select: { sessionId: true } }))
    .toEqual([{ sessionId: kept.id }]);
});

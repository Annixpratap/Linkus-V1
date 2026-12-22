import { expect, test } from "vitest";
import { db } from "../src/lib/db";
import { AccessError } from "@/features/identity/service";
import { scenarios, practiceCoverage } from "../src/features/practice/coach";
import { deletePractice, practiceHistory, practiceReply } from "../src/features/practice/service";

const candidate = () =>
  db.user.create({
    data: {
      name: "Synthetic candidate",
      email: crypto.randomUUID() + "@example.test",
      roles: { create: { role: "CANDIDATE" } },
    },
  });

test("coverage counts addressed study points, not copied questions", () => {
  const scenario = scenarios.get("data")!;
  const answer = "I would split by store so whole stores stay in the test set.";
  expect(practiceCoverage(scenario, [answer], [])).toEqual({ covered: 1, total: scenario.probes.length });
  expect(practiceCoverage(scenario, [scenario.question], []).covered).toBe(0);
});

test("saved practice is owner-only, tamper-checked and rated on completion", async () => {
  if (new URL(process.env.DATABASE_URL!).pathname !== "/linkus_test")
    throw Error("Use isolated database");
  const [owner, other] = await Promise.all([candidate(), candidate()]);
  const answers = [
    "I would split by store so whole stores stay in the test set.",
    "I would fit median imputation and the scaler on training stores only.",
    "I would compare error by region and store size with sample counts.",
  ];
  const first = await practiceReply(owner.id, { topic: "data", answer: answers[0], previous: [] });
  if ("error" in first) throw Error(first.error);
  expect(first.rating).toBeNull();

  // Another candidate cannot continue the session; rewritten history is refused.
  await expect(practiceReply(other.id, { topic: "data", session: first.session,
    answer: answers.slice(0, 2).join("\n\n"), previous: [first.feedback.next] })).rejects.toBeInstanceOf(AccessError);
  await expect(practiceReply(owner.id, { topic: "data", session: first.session,
    answer: "I changed my first answer entirely.\n\n" + answers[1], previous: [first.feedback.next] })).rejects.toBeInstanceOf(AccessError);

  const second = await practiceReply(owner.id, { topic: "data", session: first.session,
    answer: answers.slice(0, 2).join("\n\n"), previous: [first.feedback.next] });
  if ("error" in second) throw Error(second.error);
  const third = await practiceReply(owner.id, { topic: "data", session: first.session,
    answer: answers.join("\n\n"), previous: [first.feedback.next, second.feedback.next] });
  if ("error" in third) throw Error(third.error);
  expect(third.rating?.covered).toBeGreaterThanOrEqual(1);

  const [saved] = await practiceHistory(owner.id);
  expect(saved.turns.map((t) => t.answer)).toEqual(answers);
  expect(saved.coveredPoints).toBe(third.rating?.covered);
  await expect(practiceHistory(other.id)).resolves.toEqual([]);

  // A completed session cannot be extended, and only its owner can delete it.
  await expect(practiceReply(owner.id, { topic: "data", session: first.session,
    answer: answers.join("\n\n"), previous: [first.feedback.next, second.feedback.next] })).rejects.toBeInstanceOf(AccessError);
  await expect(deletePractice(other.id, saved.id)).rejects.toBeInstanceOf(AccessError);
  await deletePractice(owner.id, saved.id);
  expect(await db.practiceTurn.count({ where: { sessionId: saved.id } })).toBe(0);

  // Expired history is removed when the owner next reads it.
  const expired = await db.practiceSession.create({ data: { userId: owner.id, topicId: "data",
    totalPoints: 3, coveredPoints: 1, completedAt: new Date(), expiresAt: new Date(Date.now() - 1000) } });
  await expect(practiceHistory(owner.id)).resolves.toEqual([]);
  expect(await db.practiceSession.findUnique({ where: { id: expired.id } })).toBeNull();
});

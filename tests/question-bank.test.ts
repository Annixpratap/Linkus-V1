import { expect, test } from "vitest";
import { db } from "../src/lib/db";
import { practiceTopics } from "../src/features/practice/service";
import { appliedQuizzes } from "../prisma/applied-questions";
import { scoreQuiz } from "../src/features/assessments/scoring";

test("every seeded domain retains its quiz and has a distinct applied assessment", async () => {
  const original = ["ml", "ai", "fe", "be", "java", "dsa", "devops"].map(
    (prefix) => prefix + "-v1",
  );
  const added = Object.keys(appliedQuizzes).map(
    (domain) => domain + "-applied-v1",
  );
  const versions = await db.assessmentVersion.findMany({
    where: { id: { in: [...original, ...added] }, status: "PUBLISHED" },
    include: {
      assessment: { include: { domain: { include: { topics: true } } } },
      questions: {
        orderBy: { position: "asc" },
        include: { options: { orderBy: { position: "asc" } } },
      },
    },
  });
  expect(versions).toHaveLength(14);
  expect(new Set(versions.map((v) => v.assessmentId)).size).toBe(14);
  const prompts = new Set<string>();
  for (const version of versions) {
    const { domain } = version.assessment;
    expect(
      versions.filter((v) => v.assessment.domainId === domain.id),
    ).toHaveLength(2);
    expect(version.questions).toHaveLength(10);
    const expected = appliedQuizzes[domain.id];
    const answers: Record<string, string> = {};
    for (const [i, q] of version.questions.entries()) {
      prompts.add(q.text.trim().toLowerCase());
      if (!added.includes(version.id)) continue;
      const authored = expected.questions[i];
      expect(q.text).toBe(authored.text);
      expect(domain.topics.map((t) => t.title)).toContain(q.topic);
      expect(
        new Set(q.options.map((o) => o.text.trim().toLowerCase())).size,
      ).toBe(4);
      expect(q.options.map((o) => o.text)).toEqual(authored.options);
      answers[q.id] = q.options[authored.correctIndex].id;
    }
    if (added.includes(version.id)) {
      expect(new Set(expected.questions.map((q) => q.correctIndex)).size).toBe(
        4,
      );
      expect(scoreQuiz(version.questions, answers)).toMatchObject({
        points: 10,
        maxPoints: 10,
        percentage: 100,
      });
    }
  }
  expect(prompts.size).toBe(140);
  const practice = await practiceTopics("candidate");
  expect(new Set(practice.map((t) => t.question)).size).toBe(14);
  for (const id of Object.keys(appliedQuizzes)) {
    expect(practice.filter((t) => t.domain.id === id)).toHaveLength(2);
  }
});

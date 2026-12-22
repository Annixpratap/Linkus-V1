import { expect, test } from "vitest";
import { db } from "../src/lib/db";
import { closeOverdueInterviews } from "../src/features/interviews/auto-close";
import { eligibleInterviewEvaluations, submitInterviewEvaluation } from "../src/features/interviews/evaluations";
import { createInterviewRubric, publishInterviewRubric } from "../src/features/interviews/rubrics";
import { projectRubric } from "../src/features/interviews/project-rubric";

test("interviews left in progress close an hour after their end and stay evaluable", async () => {
  if (new URL(process.env.DATABASE_URL!).pathname !== "/linkus_test")
    throw Error("Use isolated test database");
  const domainId = "ml";
  const reviewer = await db.user.create({
    data: { name: "Synthetic interviewer", email: crypto.randomUUID() + "@example.test", roles: { create: { role: "CANDIDATE" } } },
  });
  await db.interviewerApplication.create({
    data: { userId: reviewer.id, domainId, status: "APPROVED", years: 4, profileUrl: "https://example.test", references: "Synthetic" },
  });
  const hour = 3_600_000;
  const at = (endsAgo: number) => {
    const endsAt = new Date(Date.now() - endsAgo);
    return { startsAt: new Date(endsAt.getTime() - hour), endsAt };
  };
  const overdue = await db.interviewSession.create({
    data: { candidateId: "candidate", interviewerId: reviewer.id, domainId, status: "IN_PROGRESS", ...at(hour + 5 * 60_000) },
  });
  const withinGrace = await db.interviewSession.create({
    data: { candidateId: "candidate", interviewerId: reviewer.id, domainId, status: "IN_PROGRESS", ...at(30 * 60_000) },
  });

  expect(await closeOverdueInterviews()).toBeGreaterThanOrEqual(1);
  const [closed, open] = await Promise.all([
    db.interviewSession.findUniqueOrThrow({ where: { id: overdue.id } }),
    db.interviewSession.findUniqueOrThrow({ where: { id: withinGrace.id } }),
  ]);
  expect(closed.status).toBe("COMPLETED");
  expect(closed.meetingUrl).toBeNull();
  expect(open.status).toBe("IN_PROGRESS");
  const audits = await db.auditEvent.findMany({ where: { targetId: overdue.id } });
  expect(audits).toEqual([expect.objectContaining({ action: "INTERVIEW_SESSION_AUTO_COMPLETED", actorId: reviewer.id })]);

  // Concurrent and repeated runs close each session once (others skip).
  await Promise.all([closeOverdueInterviews(), closeOverdueInterviews()]);
  expect(await db.auditEvent.count({ where: { targetId: overdue.id } })).toBe(1);

  // The interviewer can still evaluate the automatically closed interview.
  expect((await eligibleInterviewEvaluations(reviewer.id)).some((s) => s.id === overdue.id)).toBe(true);
  const { versionId } = await createInterviewRubric("admin", domainId, "Auto close " + crypto.randomUUID(), projectRubric);
  await publishInterviewRubric("admin", versionId);
  const criteria = await db.interviewRubricCriterion.findMany({ where: { versionId }, orderBy: { position: "asc" } });
  const evaluation = await submitInterviewEvaluation(reviewer.id, overdue.id, versionId,
    criteria.map(({ id }) => ({ criterionId: id, rating: 3, observation: "Explained the approach with a concrete example." })));
  expect(evaluation).toBeTruthy();
});

import { test, expect } from "vitest";
import { db } from "../src/lib/db";
import { projectRubric } from "../src/features/interviews/project-rubric";
import {
  createInterviewRubric,
  publishInterviewRubric,
} from "../src/features/interviews/rubrics";
import {
  submitInterviewEvaluation,
  submittedInterviewEvaluations,
  publishInterviewEvaluation,
} from "../src/features/interviews/evaluations";
import {
  adminCalibrationCases,
  createCalibrationCase,
  submitCalibrationReview,
  correctInterviewEvaluation,
  publishedEvaluationsForCorrection,
  setInterviewEvaluationShare,
  revokeInterviewGrant,
  candidateInterviewSharing,
  employerInterviewEvaluations,
} from "../src/features/interviews/review";
import {
  updateEvidence,
  contactInbox,
} from "../src/features/recruiting/service";

test("project ratings calibrate, publish and require a fresh grant after correction", async () => {
  if (new URL(process.env.DATABASE_URL!).pathname !== "/linkus_test")
    throw Error("Use isolated test database");
  const domainId = "ml";
  const reviewers = [];
  for (const name of ["Reviewer One", "Reviewer Two"]) {
    const reviewer = await db.user.create({
      data: {
        name,
        email: crypto.randomUUID() + "@example.test",
        roles: { create: { role: "CANDIDATE" } },
      },
    });
    await db.interviewerApplication.create({
      data: {
        userId: reviewer.id,
        domainId,
        status: "APPROVED",
        years: 4,
        profileUrl: "https://example.test",
        references: "Synthetic reviewer",
      },
    });
    reviewers.push(reviewer.id);
  }
  const { versionId } = await createInterviewRubric(
    "admin",
    domainId,
    "Synthetic project " + crypto.randomUUID(),
    projectRubric,
  );
  await publishInterviewRubric("admin", versionId);
  const criteria = await db.interviewRubricCriterion.findMany({
    where: { versionId },
    orderBy: { position: "asc" },
  });
  const ratings = criteria.map(({ id }) => ({ criterionId: id, rating: 3 }));
  const revised = ratings.map((item, i) =>
    i === 0 ? { ...item, rating: 4 } : item,
  );
  const example = await createCalibrationCase(
    "admin",
    versionId,
    "Synthetic baseline",
    "A contributor explained their feature pipeline and demonstrated a regression test.",
  );
  await submitCalibrationReview(reviewers[0], example.id, ratings);
  await expect(adminCalibrationCases(reviewers[0])).rejects.toThrow();
  expect(
    (await adminCalibrationCases("admin")).find((c) => c.id === example.id),
  ).toMatchObject({ exactAgreement: null, breakdown: [] });
  await submitCalibrationReview(reviewers[1], example.id, revised);
  const summary = (await adminCalibrationCases("admin")).find(
    (c) => c.id === example.id,
  )!;
  expect(summary.exactAgreement).toBe(75);
  expect(summary.breakdown[0]).toMatchObject({
    title: "Ownership",
    pairs: 1,
    matches: 0,
    gap: 1,
  });
  expect(summary.breakdown[1]).toMatchObject({ pairs: 1, matches: 1, gap: 0 });
  expect(summary).not.toHaveProperty("reviews");

  const candidateId = "candidate";
  const now = Date.now();
  const session = await db.interviewSession.create({
    data: {
      candidateId,
      interviewerId: reviewers[0],
      domainId,
      startsAt: new Date(now - 7200000),
      endsAt: new Date(now - 3600000),
      status: "COMPLETED",
    },
  });
  const evaluation = await submitInterviewEvaluation(
    reviewers[0],
    session.id,
    versionId,
    ratings.map((item) => ({
      ...item,
      observation: "Private synthetic observation",
    })),
  );
  await expect(submittedInterviewEvaluations(candidateId)).rejects.toThrow();
  await expect(submittedInterviewEvaluations(reviewers[0])).rejects.toThrow();
  const pending = async (id: string) =>
    (await submittedInterviewEvaluations("admin")).find(
      (item) => item.id === id,
    );
  expect(await pending(evaluation.id)).toMatchObject({
    observationCount: 4,
    previousRevision: null,
  });
  await publishInterviewEvaluation("admin", evaluation.id);
  const second = await createInterviewRubric(
    "admin",
    domainId,
    "Another rubric " + crypto.randomUUID(),
    projectRubric,
  );
  await publishInterviewRubric("admin", second.versionId);
  const duplicateRatings = await db.interviewRubricCriterion.findMany({
    where: { versionId: second.versionId },
  });
  await expect(
    submitInterviewEvaluation(
      reviewers[0],
      session.id,
      second.versionId,
      duplicateRatings.map((c) => ({ criterionId: c.id, rating: 4 })),
    ),
  ).rejects.toThrow("already been submitted");
  const share = (id: string) =>
    setInterviewEvaluationShare(candidateId, id, "northstar", "Agreed alias");
  await share(evaluation.id);
  const visible = () =>
    employerInterviewEvaluations("northstar-user", {
      kind: "interview",
      version: versionId,
    });
  const [published] = await visible();
  expect(Number(published.evaluation.score)).toBe(75);
  expect(JSON.stringify(published)).not.toContain(
    "Private synthetic observation",
  );
  const command = { kind: "interview", grant: published.id, operation: "save" };
  await expect(updateEvidence("orbit-user", command)).rejects.toThrow();
  await updateEvidence("northstar-user", command);
  await updateEvidence("northstar-user", { ...command, operation: "request" });
  expect(
    (await contactInbox(candidateId)).requests.some(
      (r) => r.grant === published.id,
    ),
  ).toBe(true);
  const correction = await correctInterviewEvaluation(
    "admin",
    evaluation.id,
    "Reviewed evidence of independent ownership",
    revised
      .map((item, i) => ({
        ...item,
        observation: i === 0 ? "Updated synthetic feedback" : "   ",
      }))
      .reverse(),
  );
  const review = await pending(correction.id);
  expect(review).toMatchObject({ observationCount: 1, previousRevision: 1 });
  expect(review?.ratings[0]).toMatchObject({
    previousRating: 3,
    rating: 4,
    observationChanged: true,
    previouslyObserved: true,
  });
  expect(review?.ratings[1]).toMatchObject({
    observation: null,
    previouslyObserved: true,
  });
  expect(JSON.stringify(review)).not.toContain("Private synthetic observation");
  expect(
    (await publishedEvaluationsForCorrection("admin")).some(
      (item) => item.id === evaluation.id,
    ),
  ).toBe(false);
  await publishInterviewEvaluation("admin", correction.id);
  expect(
    (await publishedEvaluationsForCorrection("admin")).some(
      (item) => item.id === correction.id,
    ),
  ).toBe(true);
  await expect(
    correctInterviewEvaluation(
      "admin",
      evaluation.id,
      "Stale synthetic correction",
      ratings,
    ),
  ).rejects.toThrow("latest published revision");
  await expect(share(evaluation.id)).rejects.toThrow();
  expect(await visible()).toHaveLength(0);
  await expect(
    updateEvidence(candidateId, { ...command, operation: "accept" }),
  ).rejects.toThrow();
  await share(correction.id);
  const [replacement] = await visible();
  expect(JSON.stringify(replacement)).not.toContain(
    "Updated synthetic feedback",
  );
  expect(JSON.stringify(replacement)).not.toContain(
    "Reviewed evidence of independent ownership",
  );
  expect(Number(replacement.evaluation.score)).toBe(81.25);
  expect(replacement.shortlistedAt).toBeNull();
  expect(replacement.contactStatus).toBe("NONE");
  await expect(
    revokeInterviewGrant(reviewers[0], replacement.id),
  ).rejects.toThrow();
  await revokeInterviewGrant(candidateId, replacement.id);
  await share(correction.id);
  const [fresh] = await visible();
  expect(fresh.id).not.toBe(replacement.id);
  await expect(
    revokeInterviewGrant(candidateId, replacement.id),
  ).rejects.toThrow();
  expect((await visible())[0].id).toBe(fresh.id);
  const org = await db.organization.create({
    data: { name: crypto.randomUUID() },
  });
  await setInterviewEvaluationShare(
    candidateId,
    correction.id,
    org.id,
    "Temporary alias",
  );
  await db.organization.update({
    where: { id: org.id },
    data: { active: false },
  });
  const disabled = (await candidateInterviewSharing(candidateId)).grants.find(
    (g) => g.organization.name === org.name,
  )!;
  await revokeInterviewGrant(candidateId, disabled.id);
  await db.interviewConflict.create({
    data: {
      sessionId: session.id,
      declarerId: reviewers[0],
      explanation: "Synthetic restricted note",
    },
  });
  expect(await visible()).toHaveLength(0);
  const permissions = await candidateInterviewSharing(candidateId);
  expect(permissions.grants.some((g) => g.id === fresh.id)).toBe(true);
  expect(JSON.stringify(permissions)).not.toContain(
    "Synthetic restricted note",
  );
  await revokeInterviewGrant(candidateId, fresh.id);
  expect(
    (await candidateInterviewSharing(candidateId)).grants.some(
      (g) => g.id === fresh.id,
    ),
  ).toBe(false);
  expect(
    await db.auditEvent.count({
      where: {
        action: "INTERVIEW_EVALUATION_SHARE_REVOKED",
        targetId: replacement.id,
      },
    }),
  ).toBe(1);
}, 20000);

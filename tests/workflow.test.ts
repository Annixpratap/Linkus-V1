import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "../src/lib/db";
import {
  startAttempt,
  operateAttempt,
} from "../src/features/assessments/service";
import { readResult, setShare } from "../src/features/results/service";
import { applyInterviewer } from "../src/features/professionals/service";
import {
  createDraft,
  editDraftQuestion,
  publishVersion,
  reviewApplication,
  revokeMembership,
} from "../src/features/administration/service";
import { requireApprovedInterviewer } from "../src/features/identity/service";
import { demoQuestions } from "../prisma/demo-questions";
const tag = `test-${Date.now()}`;
const candidate = `${tag}-candidate`,
  other = `${tag}-other`,
  employer = `${tag}-employer`,
  stranger = `${tag}-stranger`,
  admin = `${tag}-admin`,
  org = `${tag}-org`;
describe("PostgreSQL workflow and authorization", () => {
  beforeAll(async () => {
    for (const id of [candidate, other, employer, stranger, admin])
      await db.user.create({
        data: {
          id,
          email: `${id}@example.test`,
          name: id,
          roles: { create: { role: id === admin ? "ADMIN" : "CANDIDATE" } },
        },
      });
    await db.organization.create({
      data: {
        id: org,
        name: org,
        memberships: { create: { userId: employer } },
      },
    });
  });
  afterAll(async () => {
    await db.$disconnect();
  });
  it("resumes, protects answer keys, serializes duplicate submissions, and enforces live grants", async () => {
    const a = await startAttempt(candidate, "ml-v1");
    expect((await startAttempt(candidate, "ml-v1")).id).toBe(a.id);
    const initial = await operateAttempt(candidate, a.id, "read");
    expect(JSON.stringify(initial)).not.toContain('"correct"');
    for (let i = 1; i <= 10; i++)
      await operateAttempt(candidate, a.id, "save", {
        questionId: `q${i}`,
        optionId: `q${i}-o${i <= 7 ? 0 : 1}`,
      });
    expect(
      Object.keys((await operateAttempt(candidate, a.id, "read")).answers),
    ).toHaveLength(10);
    await expect(operateAttempt(other, a.id, "read")).rejects.toThrow();
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        operateAttempt(candidate, a.id, "submit"),
      ),
    );
    expect(new Set(results.map((r) => r.resultId)).size).toBe(1);
    const id = results[0].resultId!;
    expect((await readResult(candidate, id)).percentage).toBe(70);
    expect(await db.result.count({ where: { attemptId: a.id } })).toBe(1);
    await expect(readResult(employer, id)).rejects.toThrow();
    await setShare(candidate, id, org, true, "Agreed name");
    const shared = await readResult(employer, id);
    expect(shared.displayName).toBe("Agreed name");
    expect(shared).not.toHaveProperty("answers");
    expect(shared).not.toHaveProperty("references");
    await expect(readResult(stranger, id)).rejects.toThrow();
    await expect(readResult(other, id)).rejects.toThrow();
    await expect(setShare(other, id, org, true, "Someone")).rejects.toThrow();
    await setShare(candidate, id, org, false, "Agreed name");
    await expect(readResult(employer, id)).rejects.toThrow();
    await setShare(candidate, id, org, true, "Agreed name");
    await revokeMembership(admin, employer, org);
    await expect(readResult(employer, id)).rejects.toThrow();
  });
  it("finalizes expired saved answers and rejects later edits", async () => {
    const a = await startAttempt(other, "ml-v1");
    await operateAttempt(other, a.id, "save", {
      questionId: "q1",
      optionId: "q1-o0",
    });
    await db.attempt.update({
      where: { id: a.id },
      data: { deadline: new Date(0) },
    });
    const response = await operateAttempt(other, a.id, "save", {
      questionId: "q2",
      optionId: "q2-o0",
    });
    expect(response.rejectedEdit).toBe(true);
    expect((await readResult(other, response.resultId!)).percentage).toBe(10);
    expect(await db.attemptAnswer.count({ where: { attemptId: a.id } })).toBe(
      1,
    );
    await expect(
      db.attemptAnswer.create({
        data: { attemptId: a.id, questionId: "q2", optionId: "q2-o0" },
      }),
    ).rejects.toThrow();
  });
  it("rejects invalid cross-question options and non-admin direct calls", async () => {
    const a = await startAttempt(stranger, "ml-v1");
    await expect(
      operateAttempt(stranger, a.id, "save", {
        questionId: "q1",
        optionId: "q2-o0",
      }),
    ).rejects.toThrow();
    await expect(
      createDraft(candidate, {
        assessmentId: "ml-beginner",
        timeLimitMinutes: 20,
        questions: demoQuestions,
      }),
    ).rejects.toThrow();
  });
  it("keeps published snapshots immutable while drafts change", async () => {
    const draft = await createDraft(admin, {
      assessmentId: "ml-beginner",
      timeLimitMinutes: 20,
      questions: demoQuestions,
    });
    await editDraftQuestion(admin, draft.id, 0, {
      ...demoQuestions[0],
      text: "Updated draft question about supervised learning?",
    });
    expect(
      (await db.question.findUniqueOrThrow({ where: { id: "q1" } })).text,
    ).toBe(demoQuestions[0].text);
    await publishVersion(admin, draft.id);
    await expect(
      editDraftQuestion(admin, draft.id, 0, demoQuestions[0]),
    ).rejects.toThrow();
    await expect(
      db.question.update({ where: { id: "q1" }, data: { text: "Corruption" } }),
    ).rejects.toThrow();
    await expect(
      db.option.update({ where: { id: "q1-o0" }, data: { correct: false } }),
    ).rejects.toThrow();
    await expect(
      db.assessmentVersion.update({
        where: { id: "ml-v1" },
        data: { timeLimitMinutes: 999 },
      }),
    ).rejects.toThrow();
  });
  it("pending approval grants no restricted rights; decisions are audited", async () => {
    await applyInterviewer(candidate, {
      domainId: "ml",
      years: 4,
      profileUrl: "https://example.test/profile",
      references: "Synthetic reference for integration test",
    });
    await expect(requireApprovedInterviewer(candidate, "ml")).rejects.toThrow();
    const application = await db.interviewerApplication.findUniqueOrThrow({
      where: { userId_domainId: { userId: candidate, domainId: "ml" } },
    });
    await expect(
      reviewApplication(candidate, application.id, "APPROVED", "Self approval"),
    ).rejects.toThrow();
    await reviewApplication(
      admin,
      application.id,
      "APPROVED",
      "Synthetic review approved",
    );
    await requireApprovedInterviewer(candidate, "ml");
    await expect(requireApprovedInterviewer(candidate, "ai")).rejects.toThrow();
    await reviewApplication(
      admin,
      application.id,
      "REJECTED",
      "Synthetic reference insufficient",
    );
    await expect(requireApprovedInterviewer(candidate, "ml")).rejects.toThrow();
    expect(
      await db.auditEvent.count({ where: { targetId: application.id } }),
    ).toBe(3);
  });
});

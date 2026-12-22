import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "../src/lib/db";
import {
  candidateDashboard,
  startAttempt,
  operateAttempt,
} from "../src/features/assessments/service";
import { employerResults,readResult, setShare, sharingOptions } from "../src/features/results/service";
import {contactInbox,updateEvidence} from "../src/features/recruiting/service";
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
          roles: { create: { role: id === admin ? "ADMIN" : id===employer ? "EMPLOYER" : "CANDIDATE" } },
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
    const starts = await Promise.all(
      Array.from({ length: 5 }, () => startAttempt(candidate, "ml-v1")),
    );
    const [a] = starts;
    expect(starts.every(attempt => attempt.id === a.id &&
      attempt.deadline.getTime() === a.deadline.getTime())).toBe(true);
    expect((await startAttempt(candidate, "ml-v1")).id).toBe(a.id);
    const initial = await operateAttempt(candidate, a.id, "read");
    expect(JSON.stringify(initial)).not.toContain('"correct"');
    for (let i = 1; i <= 10; i++) {
      const saved = await operateAttempt(candidate, a.id, "save", {
        questionId: `q${i}`,
        optionId: `q${i}-o${i <= 7 ? 0 : 1}`,
      });
      expect(saved.answers[`q${i}`]).toBe(`q${i}-o${i <= 7 ? 0 : 1}`);
      expect(Object.keys(saved.answers)).toHaveLength(i);
    }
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
    await setShare(candidate, id, org, { grant: true, displayName: "Agreed name" });
    const shared = await readResult(employer, id);
    expect(shared.displayName).toBe("Agreed name");
    expect(shared).not.toHaveProperty("answers");
    expect(shared).not.toHaveProperty("references");
    await expect(readResult(stranger, id)).rejects.toThrow();
    await expect(readResult(other, id)).rejects.toThrow();
    await expect(setShare(other, id, org, { grant: true, displayName: "Someone" })).rejects.toThrow();
    const grant=(await employerResults(employer)).results[0].grantId;
    const second = await db.organization.create({
      data: { name: tag + "-second", memberships: { create: { userId: employer } } },
    });
    await setShare(candidate, id, second.id, { grant: true, displayName: "Separate alias" });
    const secondGrant = (await employerResults(employer)).results.find(r => r.grantId !== grant)!.grantId;
    await expect(readResult(employer, id)).rejects.toThrow();
    await expect(readResult(employer, id, [grant, secondGrant])).rejects.toThrow();
    await expect(readResult(employer, id, "")).rejects.toThrow();
    await expect(readResult(stranger, id, secondGrant)).rejects.toThrow();
    await expect(readResult(employer, id, grant)).resolves.toMatchObject({
      displayName: "Agreed name", organizationName: org,
    });
    await expect(readResult(employer, id, secondGrant)).resolves.toMatchObject({
      displayName: "Separate alias", organizationName: second.name,
    });
    await db.organization.update({ where: { id: second.id }, data: { active: false } });
    await expect(readResult(employer, id, secondGrant)).rejects.toThrow();
    const sortedBefore = await db.organization.count({where:{active:true,name:{lt:second.name}}});
    const options = await sharingOptions(candidate, id, Math.floor(sortedBefore / 20) + 1);
    expect(options.organizations.find(o => o.id === second.id)).toMatchObject({
      active:false, shares:[{grantId:secondGrant}],
    });
    await expect(setShare(other, id, second.id, { grant: false, grantId: secondGrant })).rejects.toThrow();
    await expect(setShare(candidate, id, second.id, { grant: false, grantId: grant })).rejects.toThrow();
    await setShare(candidate, id, second.id, { grant: false, grantId: secondGrant });
    await expect(readResult(employer, id, secondGrant)).rejects.toThrow();
    const act=(user:string,operation:string)=>updateEvidence(user,{kind:"quiz",grant,operation});
    await expect(act("orbit-user","save")).rejects.toThrow();
    await act(employer,"save");
    await act(employer,"request");
    await expect(act(other,"accept")).rejects.toThrow();
    await act(candidate,"accept");
    await setShare(candidate, id, org, { grant: true, displayName: "Agreed name" });
    expect((await employerResults(employer,1,{saved:true})).results[0].contactStatus).toBe("ACCEPTED");
    expect((await employerResults(employer,1,{domain:"backend"})).totalCount).toBe(0);
    await setShare(candidate, id, org, { grant: false, grantId: grant });
    expect((await contactInbox(candidate)).requests).toHaveLength(0);
    await expect(readResult(employer, id)).rejects.toThrow();
    await setShare(candidate, id, org, { grant: true, displayName: "Agreed name" });
    await expect(act(employer,"save")).rejects.toThrow();
    await expect(setShare(candidate, id, org, {grant:false, grantId:grant})).rejects.toThrow();
    const replacement = (await employerResults(employer)).results[0].grantId;
    expect(replacement).not.toBe(grant);
    await expect(readResult(employer, id, replacement)).resolves.toMatchObject({displayName:"Agreed name"});
    expect(await db.auditEvent.count({where:{targetId:id,action:"SHARE_REVOKED"}})).toBe(2);
    await expect(readResult(employer, id, grant)).rejects.toThrow();
    expect((await employerResults(employer,1,{saved:true})).totalCount).toBe(0);
    await revokeMembership(admin, employer, org);
    expect((await employerResults(employer)).totalCount).toBe(0);
    await expect(readResult(employer, id)).rejects.toThrow();
  });
  it("keeps expired permissions removable beyond the first 20 attempts", async () => {
    const userId = `${tag}-history`;
    const organizationId = `${tag}-archive`;
    await db.user.create({
      data: { id: userId, email: `${userId}@example.test`, name: "History",
        roles: { create: { role: "CANDIDATE" } } },
    });
    await db.organization.create({
      data: { id: organizationId, name: organizationId, memberships: { create: { userId: employer } } },
    });
    const archive = await db.assessment.create({
      data: { title: userId, domainId: "ml", versions: { create: Array.from({ length: 21 }, (_, i) => ({
        number: i + 1, status: "PUBLISHED", publishedAt: new Date("2024-01-01T00:00:00Z"),
      })) } },
      include: { versions: { orderBy: { number: "asc" } } },
    });
    const attempts = archive.versions.map(({ id }, i) => ({
      id: `${userId}-${i}`, userId, versionId: id,
      startedAt: new Date(Date.UTC(2024, 0, i + 1)),
      submittedAt: new Date(Date.UTC(2024, 0, i + 1, 0, 10)),
      deadline: new Date(Date.UTC(2024, 0, i + 1, 0, 20)),
    }));
    await db.attempt.createMany({ data: attempts });
    await db.result.createMany({ data: attempts.map((a, i) => ({
      attemptId: a.id, points: 1, maxPoints: 1, percentage: 100, breakdown: {},
      createdAt: a.submittedAt, sharingExpiresAt: new Date(Date.UTC(2024, 6, i + 1, 0, 10)),
    })) });
    const { id } = await db.result.findUniqueOrThrow({ where: { attemptId: attempts[0].id } });
    const { grantId } = await db.resultShare.create({
      data: { resultId: id, organizationId, displayName: "Archive", grantedAt: attempts[0].submittedAt },
    });
    expect((await candidateDashboard(userId)).attempts).toHaveLength(20);
    expect((await candidateDashboard(userId, 2)).attempts).toMatchObject([{ result: { id } }]);
    await expect(readResult(userId, id)).resolves.toMatchObject({ shareable: false });
    await expect(readResult(employer, id, grantId)).rejects.toThrow();
    await expect(setShare(userId, id, organizationId, { grant: true, displayName: "Archive" }))
      .rejects.toThrow("no longer available");
    expect((await sharingOptions(userId, id)).organizations).toMatchObject([
      { id: organizationId, shares: [{ grantId }] },
    ]);
    await setShare(userId, id, organizationId, { grant: false, grantId });
    expect((await sharingOptions(userId, id)).totalCount).toBe(0);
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

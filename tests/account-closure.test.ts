import { randomUUID } from "node:crypto";
import { access, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { expect, test, vi } from "vitest";
import { db } from "../src/lib/db";
import { createAssessment } from "../src/features/administration/service";
import { privateResumeDirectory, resumePath } from "../src/features/candidate-profile/storage";
import { closeAccount } from "../src/features/privacy/closure";
import { answerPrivacyRequest, myPrivacyRequests, submitPrivacyRequest } from "../src/features/privacy/service";
import { setShare } from "../src/features/results/service";

if (new URL(process.env.DATABASE_URL!).pathname !== "/linkus_test")
  throw Error("Use isolated test database");

const person = (name: string, ...roles: string[]) =>
  db.user.create({
    data: {
      name, email: randomUUID() + "@example.test", clerkUserId: "user_" + randomUUID(),
      roles: { create: roles.map((role) => ({ role })) },
    },
  });
const questions = Array.from({ length: 10 }, (_, i) => ({
  text: `Synthetic question ${i}`, topic: "Basics", options: ["A", "B", "C", "D"], correctIndex: 0,
}));

test("an admin can create the first quiz in an empty domain, once", async () => {
  const [admin, candidate] = await Promise.all([person("Synthetic admin", "ADMIN"), person("Synthetic candidate", "CANDIDATE")]);
  const domain = await db.domain.create({ data: { name: "Domain " + randomUUID(), description: "Synthetic domain" } });
  const input = { domainId: domain.id, title: "First quiz", level: "Beginner", timeLimitMinutes: 20, questions };
  await expect(createAssessment(candidate.id, input)).rejects.toThrow();
  await expect(createAssessment(admin.id, { ...input, domainId: "missing" })).rejects.toThrow();
  const outcomes = await Promise.allSettled([createAssessment(admin.id, input), createAssessment(admin.id, { ...input, title: "first QUIZ" })]);
  expect(outcomes.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
  const [quiz] = await db.assessment.findMany({
    where: { domainId: domain.id }, include: { versions: { include: { questions: true } } },
  });
  expect(quiz.versions).toMatchObject([{ number: 1, status: "DRAFT" }]);
  expect(quiz.versions[0].questions).toHaveLength(10);
});

test("closing an account removes access, sharing, bookings and private data", async () => {
  const [admin, user, interviewer, other] = await Promise.all([
    person("Synthetic admin", "ADMIN"), person("Synthetic leaver", "CANDIDATE"),
    person("Synthetic interviewer", "CANDIDATE"), person("Synthetic other", "CANDIDATE"),
  ]);
  const domain = await db.domain.create({ data: { name: "Domain " + randomUUID(), description: "Synthetic domain" } });
  const organization = await db.organization.create({ data: { name: "Org " + randomUUID() } });
  const quiz = await createAssessment(admin.id, { domainId: domain.id, title: "Closure quiz", level: "Beginner", timeLimitMinutes: 20, questions });
  await db.assessmentVersion.update({ where: { id: quiz.versions[0].id }, data: { status: "PUBLISHED", publishedAt: new Date() } });
  const now = Date.now(), day = 86_400_000;
  const attempt = await db.attempt.create({
    data: {
      userId: user.id, versionId: quiz.versions[0].id, deadline: new Date(now), submittedAt: new Date(now),
      result: { create: { points: 5, maxPoints: 10, percentage: 50, breakdown: [], sharingExpiresAt: new Date(now + 90 * day) } },
    },
    include: { result: true },
  });
  await setShare(user.id, attempt.result!.id, organization.id, { grant: true, displayName: "Synthetic leaver" });
  const session = (candidateId: string, interviewerId: string, offset: number) => db.interviewSession.create({
    data: { candidateId, interviewerId, domainId: domain.id, startsAt: new Date(now + offset * day), endsAt: new Date(now + offset * day + 3_600_000), meetingUrl: "https://meet.example.test/x" },
  });
  const asCandidate = await session(user.id, interviewer.id, 3);
  const asInterviewer = await session(other.id, user.id, 4);
  const storageKey = randomUUID();
  await mkdir(privateResumeDirectory(), { recursive: true });
  await writeFile(resumePath(storageKey), "%PDF-synthetic");
  await db.candidateProfile.create({
    data: { userId: user.id, displayName: "Synthetic leaver", resumeStorageKey: storageKey, resumeFileName: "resume.pdf", resumeSizeBytes: 14, resumeUploadedAt: new Date(), projects: { create: { title: "P", description: "D", position: 0 } } },
  });
  await db.practiceSession.create({ data: { userId: user.id, topicId: "data", totalPoints: 3, expiresAt: new Date(now + day) } });

  const { request } = await submitPrivacyRequest(user.id, { kind: "ACCOUNT_CLOSURE", details: "Synthetic reason" });
  const own = await submitPrivacyRequest(admin.id, { kind: "ACCOUNT_CLOSURE" });
  await expect(closeAccount(other.id, request.id, user.email)).rejects.toThrow();
  await expect(closeAccount(admin.id, request.id, "wrong@example.test")).rejects.toThrow("does not match");
  await expect(closeAccount(admin.id, own.request.id, admin.email)).rejects.toThrow("Another administrator");
  await expect(answerPrivacyRequest(admin.id, request.id, { outcome: "FULFILLED", response: "Marked done only" })).rejects.toThrow("Close the account");
  expect((await db.user.findUniqueOrThrow({ where: { id: user.id } })).active).toBe(true);

  // Two operators at once: one closure, one refusal, one audit record.
  const second = await person("Second admin", "ADMIN");
  const both = await Promise.allSettled([closeAccount(admin.id, request.id, user.email), closeAccount(second.id, request.id, user.email)]);
  expect(both.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
  expect(await db.auditEvent.count({ where: { action: "ACCOUNT_CLOSED", targetId: request.id } })).toBe(1);

  const closed = await db.user.findUniqueOrThrow({ where: { id: user.id }, include: { profile: true, practiceSessions: true, privacyRequests: true } });
  expect(closed).toMatchObject({ active: false, name: "Closed account", clerkUserId: null, githubId: null, profile: null, practiceSessions: [] });
  expect(closed.email).toMatch(/^closed-.+@account\.invalid$/);
  expect(closed.privacyRequests).toMatchObject([{ status: "FULFILLED", details: null }]);
  const share = await db.resultShare.findFirstOrThrow({ where: { resultId: attempt.result!.id } });
  expect(share.revokedAt).not.toBeNull();
  expect(share.displayName).toBe("Closed account");
  await expect(setShare(user.id, attempt.result!.id, organization.id, { grant: true, displayName: "Back again" })).rejects.toThrow();
  expect(await db.interviewSession.findUniqueOrThrow({ where: { id: asCandidate.id } })).toMatchObject({ status: "CANCELLED", meetingUrl: null });
  expect(await db.interviewSession.findUniqueOrThrow({ where: { id: asInterviewer.id } })).toMatchObject({ status: "REASSIGNMENT_REQUIRED", meetingUrl: null });
  expect(await db.interviewNotification.count({ where: { recipientId: user.id, status: "PENDING" } })).toBe(0);
  expect(await db.interviewNotification.count({ where: { sessionId: asCandidate.id, recipientId: interviewer.id } })).toBe(1);
  await expect(access(resumePath(storageKey))).rejects.toThrow();
  expect(await db.fileDeletion.count({ where: { storageKey } })).toBe(0);
  await expect(myPrivacyRequests(user.id)).rejects.toThrow();
});

test("a requester sees the answer, and production needs a contact and permanent storage", async () => {
  const [admin, user] = await Promise.all([person("Synthetic admin", "ADMIN"), person("Synthetic asker", "CANDIDATE")]);
  const { request } = await submitPrivacyRequest(user.id, { kind: "ACCESS" });
  await expect(answerPrivacyRequest(user.id, request.id, { outcome: "FULFILLED", response: "Answering myself" })).rejects.toThrow();
  await answerPrivacyRequest(admin.id, request.id, { outcome: "FULFILLED", response: "Here is what we hold." });
  await expect(answerPrivacyRequest(admin.id, request.id, { outcome: "DECLINED", response: "Changed my mind" })).rejects.toThrow();
  expect(await myPrivacyRequests(user.id)).toMatchObject([{ status: "FULFILLED", response: "Here is what we hold." }]);

  vi.stubEnv("NODE_ENV", "production");
  try {
    expect(() => privateResumeDirectory()).toThrow();
    vi.stubEnv("RESUME_STORAGE_DIR", "relative/folder");
    expect(() => privateResumeDirectory()).toThrow();
    const directory = path.resolve("/data/resumes");
    vi.stubEnv("RESUME_STORAGE_DIR", directory);
    expect(privateResumeDirectory()).toBe(directory);
    vi.resetModules();
    expect((await import("../src/features/privacy/service")).privacyIntakeAvailable).toBe(false);
    vi.stubEnv("PRIVACY_CONTACT_EMAIL", "privacy@example.test");
    vi.resetModules();
    expect((await import("../src/features/privacy/service")).privacyIntakeAvailable).toBe(true);
  } finally {
    vi.unstubAllEnvs();
    vi.resetModules();
  }
});

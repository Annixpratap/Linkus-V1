import "dotenv/config";
import { afterAll, expect, it } from "vitest";
import { db } from "../src/lib/db";
import { recordInterviewConsent } from "../src/features/interviews/recording-consent";

afterAll(async () => {
  await db.$disconnect();
});

it("denies outsiders and atomically cancels capture with one stop job on repeated withdrawal", async () => {
  const tag = `recording-${Date.now()}`;
  for (const suffix of ["candidate", "interviewer", "outsider"]) {
    const id = `${tag}-${suffix}`;
    await db.user.create({
      data: { id, name: id, email: `${id}@example.test` },
    });
  }
  const candidateId = `${tag}-candidate`,
    interviewerId = `${tag}-interviewer`;
  await db.interviewerApplication.create({
    data: {
      userId: interviewerId,
      domainId: "ml",
      years: 3,
      profileUrl: "https://example.test/profile",
      references: "Synthetic fixture",
      status: "APPROVED",
    },
  });
  const startsAt = new Date(Date.now() + 86400000);
  const session = await db.interviewSession.create({
    data: {
      candidateId,
      interviewerId,
      domainId: "ml",
      startsAt,
      endsAt: new Date(startsAt.getTime() + 3600000),
    },
  });
  await expect(
    recordInterviewConsent(`${tag}-outsider`, {
      sessionId: session.id,
      accepted: true,
    }),
  ).rejects.toThrow();
  await recordInterviewConsent(candidateId, {
    sessionId: session.id,
    accepted: true,
  });
  await recordInterviewConsent(interviewerId, {
    sessionId: session.id,
    accepted: true,
  });
  await db.interviewRecordingJob.create({
    data: { sessionId: session.id, generation: 1, operation: "START" },
  });
  await Promise.all(
    [1, 2].map(() =>
      recordInterviewConsent(candidateId, {
        sessionId: session.id,
        accepted: false,
      }),
    ),
  );
  const jobs = await db.interviewRecordingJob.findMany({
    where: { sessionId: session.id },
  });
  expect(jobs.filter((job) => job.operation === "STOP")).toHaveLength(1);
  expect(jobs.find((job) => job.operation === "START")?.status).toBe(
    "CANCELLED",
  );
  expect(
    await db.interviewRecordingConsent.count({
      where: { sessionId: session.id },
    }),
  ).toBe(4);
});

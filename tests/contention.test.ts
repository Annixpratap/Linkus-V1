import { expect, test } from "vitest";
import { db } from "../src/lib/db";
import {
  startAttempt,
  operateAttempt,
} from "../src/features/assessments/service";
import {
  bookInterview,
  interviewerTotals,
} from "../src/features/interviews/service";
import { pilotMetrics } from "../src/features/administration/metrics";
import { practiceReply } from "../src/features/practice/service";

test("simultaneous submissions, slot reservation and practice limits", async () => {
  if (new URL(process.env.DATABASE_URL!).pathname !== "/linkus_test")
    throw Error("Isolated database required");
  const prefix = crypto.randomUUID();
  const people = await Promise.all(
    Array.from({ length: 11 }, (_, i) =>
      db.user.create({
        data: {
          name: "Load fixture",
          email: prefix + i + "@example.test",
          roles: { create: { role: "CANDIDATE" } },
        },
      }),
    ),
  );
  const [host, ...candidates] = people;
  await db.interviewerApplication.create({
    data: {
      userId: host.id,
      domainId: "ml",
      status: "APPROVED",
      references: "Synthetic only",
      profileUrl: "https://example.test",
      years: 3,
    },
  });
  const now = Date.now();
  const slot = await db.interviewAvailability.create({
    data: {
      interviewerId: host.id,
      domainId: "ml",
      startsAt: new Date(now + 86400000),
      endsAt: new Date(now + 90000000),
      timeZone: "UTC",
    },
  });
  const attempts = await Promise.all(
    candidates.map((c) => startAttempt(c.id, "ml-v1")),
  );
  const start = performance.now();
  const [submissions, bookings] = await Promise.all([
    Promise.all(
      attempts.flatMap((a) =>
        [1, 2].map(() => operateAttempt(a.userId, a.id, "submit")),
      ),
    ),
    Promise.allSettled(candidates.map((c) => bookInterview(c.id, slot.id))),
  ]);
  console.info(
    "Synthetic burst elapsed ms",
    Math.round(performance.now() - start),
  );
  expect(new Set(submissions.map((r) => r.resultId)).size).toBe(10);
  expect(bookings.filter((b) => b.status === "fulfilled")).toHaveLength(1);
  expect(await interviewerTotals(host.id)).toEqual({ booked: 1, completed: 0 });
  for (const answer of [
    "a".repeat(781),
    "Baseline comparison\n\nAn extra reply",
  ]) {
    await expect(
      practiceReply(host.id, { topic: "evaluation", answer }),
    ).rejects.toThrow();
  }
  await expect(
    practiceReply(host.id, {
      topic: "evaluation",
      answer: "Baseline comparison\n\nx",
      previous: ["What changes?"],
    }),
  ).rejects.toThrow();
  const replies = await Promise.all(
    Array.from({ length: 32 }, () =>
      practiceReply(host.id, {
        topic: "evaluation",
        answer: "Baseline comparison",
      }),
    ),
  );
  expect(replies.filter((r) => r.feedback)).toHaveLength(30);
  await expect(pilotMetrics(host.id)).rejects.toThrow();
  expect((await pilotMetrics("admin")).finalized).toBeGreaterThanOrEqual(10);
}, 30000);

import { expect, test } from "vitest";
import { db } from "../src/lib/db";
import { AccessError } from "@/features/identity/service";
import { practiceProjects } from "../src/features/practice/service";
import {
  candidateResumeForOwner,
  interviewerCandidateProfile,
  interviewerCandidateResume,
  storeCandidateResume,
  removeCandidateResume,
} from "../src/features/candidate-profile/service";
import { professionalSessions } from "../src/features/interviews/service";
import {
  declareInterviewConflict,
  resolveInterviewConflict,
} from "../src/features/interviews/review";

test("profile and PDF respect conflict review, domain approval and missing files", async () => {
  if (new URL(process.env.DATABASE_URL!).pathname !== "/linkus_test")
    throw Error("Use isolated database");
  const candidate = await db.user.create({
    data: {
      name: "Synthetic candidate",
      email: crypto.randomUUID() + "@example.test",
      roles: { create: { role: "CANDIDATE" } },
      profile: {
        create: {
          displayName: "Example",
          projects: {
            create: {
              position: 0,
              title: "Book search",
              description: "A fictional catalog",
              projectUrl: "https://example.test/private",
            },
          },
          resumeFileName: "absent.pdf",
          resumeStorageKey: crypto.randomUUID(),
          resumeSizeBytes: 12,
          resumeUploadedAt: new Date(),
        },
      },
    },
  });
  const reviewer = await db.user.create({
    data: {
      name: "Synthetic reviewer",
      email: crypto.randomUUID() + "@example.test",
      applications: {
        create: {
          domainId: "ml",
          status: "APPROVED",
          years: 4,
          profileUrl: "https://example.test",
          references: "Synthetic",
        },
      },
    },
  });
  await expect(practiceProjects(candidate.id)).resolves.toEqual([
    { title: "Book search", description: "A fictional catalog" },
  ]);
  await expect(practiceProjects(reviewer.id)).rejects.toBeInstanceOf(AccessError);
  const startsAt = new Date(Date.now() + 86400000);
  const { id } = await db.interviewSession.create({
    data: {
      candidateId: candidate.id,
      interviewerId: reviewer.id,
      domainId: "ml",
      startsAt,
      endsAt: new Date(startsAt.getTime() + 3600000),
    },
  });
  const profile = () => interviewerCandidateProfile(reviewer.id, id);
  const pdf = () => interviewerCandidateResume(reviewer.id, id);
  const visible = async () =>
    (await professionalSessions(reviewer.id)).find((item) => item.id === id)
      ?.canReviewProfile;
  await expect(candidateResumeForOwner(candidate.id)).rejects.toBeInstanceOf(
    AccessError,
  );
  await expect(pdf()).rejects.toBeInstanceOf(AccessError);
  await storeCandidateResume(
    candidate.id,
    new File(["%PDF-1.4\n%%EOF"], "sample.pdf", { type: "application/pdf" }),
  );
  try {
    await expect(profile()).resolves.toMatchObject({
      candidateName: "Example",
    });
    await expect(pdf()).resolves.toMatchObject({ fileName: "sample.pdf" });
    await expect(visible()).resolves.toBe(true);
    const conflict = await declareInterviewConflict(
      reviewer.id,
      id,
      "Synthetic conflict for review",
    );
    await expect(visible()).resolves.toBe(false);
    await expect(profile()).rejects.toBeInstanceOf(AccessError);
    await expect(pdf()).rejects.toBeInstanceOf(AccessError);
    await expect(candidateResumeForOwner(candidate.id)).resolves.toMatchObject({
      fileName: "sample.pdf",
    });
    await resolveInterviewConflict(
      "admin",
      conflict.id,
      "CLEARED",
      "Synthetic review completed",
    );
    await expect(visible()).resolves.toBe(true);
    await expect(pdf()).resolves.toMatchObject({ fileName: "sample.pdf" });
    await db.interviewerApplication.updateMany({
      where: { userId: reviewer.id },
      data: { status: "REJECTED" },
    });
    await expect(profile()).rejects.toBeInstanceOf(AccessError);
    await expect(pdf()).rejects.toBeInstanceOf(AccessError);
  } finally {
    await removeCandidateResume(candidate.id);
  }
});

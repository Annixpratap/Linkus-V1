import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { privateResumeDirectory } from "./storage";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { AccessError } from "@/features/identity/service";
import { db } from "@/lib/db";

const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const MAX_PROJECTS = 5;
const optionalText = (max: number) => z.string().trim().max(max).transform((value) => value || null);
const optionalHttpsUrl = z.preprocess(
  (value) => typeof value === "string" && value.trim() === "" ? null : value,
  z.string().url().max(500).refine((value) => new URL(value).protocol === "https:", "Use an HTTPS link.").nullable(),
);

const profileInput = z.object({
  displayName: z.string().trim().min(1).max(100),
  headline: optionalText(120),
  summary: optionalText(2000),
  institution: optionalText(160),
  degree: optionalText(160),
  graduationYear: z.number().int().min(1950).max(2150).nullable(),
  portfolioUrl: optionalHttpsUrl,
  githubUrl: optionalHttpsUrl,
  projects: z.array(z.object({
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().min(1).max(1000),
    projectUrl: optionalHttpsUrl,
  }).strict()).max(MAX_PROJECTS),
}).strict();

function resumePath(storageKey: string) {
  const key = z.string().uuid().parse(storageKey);
  return path.join(privateResumeDirectory(), `${key}.pdf`);
}

async function requireCandidate(userId: string) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, active: true, roles: { select: { role: true } } },
  });
  if (!user?.active || !user.roles.some(({ role }) => role === "CANDIDATE")) throw new AccessError();
  return user;
}

async function lockCandidate(tx: Prisma.TransactionClient, userId: string) {
  await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { active: true, roles: { select: { role: true } } },
  });
  if (!user?.active || !user.roles.some(({ role }) => role === "CANDIDATE")) throw new AccessError();
}

export async function candidateProfile(userId: string) {
  const user = await requireCandidate(userId);
  const profile = await db.candidateProfile.findUnique({
    where: { userId },
    select: {
      displayName: true,
      headline: true,
      summary: true,
      institution: true,
      degree: true,
      graduationYear: true,
      portfolioUrl: true,
      githubUrl: true,
      resumeFileName: true,
      resumeSizeBytes: true,
      resumeUploadedAt: true,
      projects: { orderBy: { position: "asc" }, select: { title: true, description: true, projectUrl: true } },
    },
  });
  return profile ?? {
    displayName: user.name,
    headline: null,
    summary: null,
    institution: null,
    degree: null,
    graduationYear: null,
    portfolioUrl: null,
    githubUrl: null,
    resumeFileName: null,
    resumeSizeBytes: null,
    resumeUploadedAt: null,
    projects: [],
  };
}

export async function saveCandidateProfile(userId: string, input: unknown) {
  const data = profileInput.parse(input);
  await requireCandidate(userId);
  await db.$transaction(async (tx) => {
    await lockCandidate(tx, userId);
    await tx.candidateProfile.upsert({
      where: { userId },
      create: {
        userId,
        displayName: data.displayName,
        headline: data.headline,
        summary: data.summary,
        institution: data.institution,
        degree: data.degree,
        graduationYear: data.graduationYear,
        portfolioUrl: data.portfolioUrl,
        githubUrl: data.githubUrl,
      },
      update: {
        displayName: data.displayName,
        headline: data.headline,
        summary: data.summary,
        institution: data.institution,
        degree: data.degree,
        graduationYear: data.graduationYear,
        portfolioUrl: data.portfolioUrl,
        githubUrl: data.githubUrl,
      },
    });
    await tx.candidateProject.deleteMany({ where: { profileId: userId } });
    if (data.projects.length) {
      await tx.candidateProject.createMany({
        data: data.projects.map((project, position) => ({ ...project, profileId: userId, position })),
      });
    }
  });
}

export async function storeCandidateResume(userId: string, file: File) {
  await requireCandidate(userId);
  if (file.size < 1 || file.size > MAX_RESUME_BYTES || file.type !== "application/pdf") {
    throw new Error("RESUME_FILE_INVALID");
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length < 5 || bytes.subarray(0, 5).toString("ascii") !== "%PDF-") {
    throw new Error("RESUME_FILE_INVALID");
  }

  const storageKey = randomUUID();
  const directory = privateResumeDirectory();
  const target = resumePath(storageKey);
  const temporary = `${target}.tmp`;
  await mkdir(directory, { recursive: true, mode: 0o700 });
  await writeFile(temporary, bytes, { flag: "wx", mode: 0o600 });
  await rename(temporary, target);

  let oldKey: string | null = null;
  try {
    await db.$transaction(async (tx) => {
      await lockCandidate(tx, userId);
      const previous = await tx.candidateProfile.findUnique({ where: { userId }, select: { resumeStorageKey: true } });
      oldKey = previous?.resumeStorageKey ?? null;
      const metadata = {
        resumeStorageKey: storageKey,
        resumeFileName: file.name.replace(/[\r\n\\/]/g, "_").slice(0, 180) || "resume.pdf",
        resumeSizeBytes: bytes.length,
        resumeUploadedAt: new Date(),
      };
      await tx.candidateProfile.upsert({
        where: { userId },
        create: { userId, displayName: (await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true } })).name, ...metadata },
        update: metadata,
      });
    });
  } catch (error) {
    await rm(target, { force: true });
    throw error;
  }
  if (oldKey) await rm(resumePath(oldKey), { force: true });
}

export async function removeCandidateResume(userId: string) {
  await requireCandidate(userId);
  const storageKey = await db.$transaction(async (tx) => {
    await lockCandidate(tx, userId);
    const profile = await tx.candidateProfile.findUnique({ where: { userId }, select: { resumeStorageKey: true } });
    if (!profile?.resumeStorageKey) return null;
    await tx.candidateProfile.update({
      where: { userId },
      data: { resumeStorageKey: null, resumeFileName: null, resumeSizeBytes: null, resumeUploadedAt: null },
    });
    return profile.resumeStorageKey;
  });
  if (storageKey) await rm(resumePath(storageKey), { force: true });
}

export async function candidateResumeForOwner(userId: string) {
  await requireCandidate(userId);
  const profile = await db.candidateProfile.findUnique({ where: { userId }, select: { resumeStorageKey: true, resumeFileName: true } });
  if (!profile?.resumeStorageKey || !profile.resumeFileName) throw new AccessError();
  return readPrivateResume(profile.resumeStorageKey, profile.resumeFileName);
}

async function readPrivateResume(storageKey: string, fileName: string) {
  if (!z.string().uuid().safeParse(storageKey).success) throw new AccessError();
  try {
    return { bytes: await readFile(resumePath(storageKey)), fileName };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new AccessError();
    throw error;
  }
}

async function preparationAccess(userId: string, sessionId: string): Promise<Prisma.InterviewSessionWhereInput> {
  const scope = await db.interviewSession.findFirst({
    where: { id: sessionId, interviewerId: userId },
    select: { domainId: true },
  });
  if (!scope) throw new AccessError();
  return {
    id: sessionId,
    interviewerId: userId,
    domainId: scope.domainId,
    status: { in: ["SCHEDULED", "IN_PROGRESS", "COMPLETED"] },
    conflicts: { none: { blocking: true } },
    interviewer: {
      active: true,
      applications: { some: { domainId: scope.domainId, status: "APPROVED" } },
    },
  };
}

export async function interviewerCandidateProfile(userId: string, sessionId: string) {
  const session = await db.interviewSession.findFirst({
    where: await preparationAccess(userId, sessionId),
    select: {
      candidate: { select: { profile: { select: {
        displayName: true, headline: true, summary: true, institution: true, degree: true,
        graduationYear: true, portfolioUrl: true, githubUrl: true, resumeFileName: true,
        projects: { orderBy: { position: "asc" }, select: { title: true, description: true, projectUrl: true } },
      } }, name: true } },
    },
  });
  if (!session) throw new AccessError();
  const profile = session.candidate.profile;
  return {
    candidateName: profile?.displayName ?? session.candidate.name,
    profile: profile ? {
      headline: profile.headline,
      summary: profile.summary,
      institution: profile.institution,
      degree: profile.degree,
      graduationYear: profile.graduationYear,
      portfolioUrl: profile.portfolioUrl,
      githubUrl: profile.githubUrl,
      resumeFileName: profile.resumeFileName,
      projects: profile.projects,
    } : null,
  };
}

export async function interviewerCandidateResume(userId: string, sessionId: string) {
  const session = await db.interviewSession.findFirst({
    where: await preparationAccess(userId, sessionId),
    select: { candidate: { select: { profile: { select: { resumeStorageKey: true, resumeFileName: true } } } } },
  });
  const resume = session?.candidate.profile;
  if (!resume?.resumeStorageKey || !resume.resumeFileName) throw new AccessError();
  return readPrivateResume(resume.resumeStorageKey, resume.resumeFileName);
}

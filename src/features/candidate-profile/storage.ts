import { access, constants, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { db } from "@/lib/db";

export class ResumeStorageError extends Error {}

// Hosted deployments must name a persistent directory. Without one, a new
// release would silently discard every uploaded résumé.
export function privateResumeDirectory(databaseUrl = process.env.DATABASE_URL) {
  const configured = process.env.RESUME_STORAGE_DIR;
  if (configured) {
    if (!path.isAbsolute(configured)) throw new ResumeStorageError();
    return path.normalize(configured);
  }
  if (process.env.NODE_ENV === "production") throw new ResumeStorageError();
  const database = new URL(databaseUrl ?? "").pathname;
  const suffix =
    database === "/linkus_test"
      ? "-test"
      : database === "/linkus_e2e"
        ? "-e2e"
        : "";
  return path.resolve(process.cwd(), ".local", "private-resumes" + suffix);
}

export function resumePath(storageKey: string) {
  const key = z.string().uuid().parse(storageKey);
  return path.join(privateResumeDirectory(), `${key}.pdf`);
}

export async function resumeStorageWritable() {
  try {
    const directory = privateResumeDirectory();
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await access(directory, constants.R_OK | constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

// Remove files queued by a committed account closure. Safe to repeat.
export async function sweepFileDeletions(limit = 200) {
  const queued = await db.fileDeletion.findMany({ orderBy: { createdAt: "asc" }, take: limit });
  let removed = 0;
  for (const { storageKey } of queued) {
    await rm(resumePath(storageKey), { force: true });
    removed += (await db.fileDeletion.deleteMany({ where: { storageKey } })).count;
  }
  return removed;
}

import { lstat, opendir } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { db } from "@/lib/db";
import { privateResumeDirectory } from "@/features/candidate-profile/storage";

const key = z.string().uuid();

async function directoryExists(directory: string) {
  try {
    const stat = await lstat(directory);
    if (!stat.isDirectory() || stat.isSymbolicLink())
      throw new Error("Unsafe storage directory");
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw error;
  }
}

export async function resumeCounts(
  directory: string,
  references: readonly string[],
) {
  const counts = {
    matched: 0,
    missing: 0,
    invalidReferences: 0,
    unlinked: 0,
    temporary: 0,
    unexpected: 0,
  };
  const pending = new Set<string>();
  for (const reference of references) {
    if (key.safeParse(reference).success) pending.add(reference);
    else counts.invalidReferences++;
  }
  if (
    (await directoryExists(path.dirname(directory))) &&
    (await directoryExists(directory))
  ) {
    for await (const entry of await opendir(directory)) {
      const parts = /^([a-f0-9-]+)\.pdf(\.tmp)?$/i.exec(entry.name);
      if (!entry.isFile() || !parts || !key.safeParse(parts[1]).success)
        counts.unexpected++;
      else if (parts[2]) counts.temporary++;
      else if (pending.delete(parts[1])) counts.matched++;
      else counts.unlinked++;
    }
  }
  counts.missing = pending.size;
  return counts;
}

export async function retentionPreview() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (
    process.env.NODE_ENV === "production" ||
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    !["/linkus", "/linkus_test", "/linkus_e2e"].includes(url.pathname) ||
    url.search
  )
    throw new Error("Expected a plain local Linkus development URL");

  const { references, thresholds } = await db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SET TRANSACTION READ ONLY`;
      const [thresholds] = await tx.$queryRaw<
        Array<{
          quizSharingExpired: number;
          quizHistoryDue: number;
          auditDue: number;
          deliveredPayloadsDue: number;
          practiceDue: number;
        }>
      >`
      SELECT
        (SELECT count(*)::int FROM "Result" WHERE "sharingExpiresAt" <= now()) AS "quizSharingExpired",
        (SELECT count(*)::int FROM "Result" WHERE "createdAt" + interval '12 months' <= now()) AS "quizHistoryDue",
        (SELECT count(*)::int FROM "AuditEvent" WHERE "createdAt" + interval '1 year' <= now()) AS "auditDue",
        (SELECT count(*)::int FROM "InterviewNotification"
          WHERE status = 'DELIVERED' AND "deliveredAt" + interval '30 days' <= now()) AS "deliveredPayloadsDue",
        (SELECT count(*)::int FROM "PracticeSession" WHERE "expiresAt" <= now()) AS "practiceDue"
    `;
      const references: string[] = [];
      let cursor: string | undefined;
      for (;;) {
        const batch: { resumeStorageKey: string | null }[] =
          await tx.candidateProfile.findMany({
            where: {
              resumeStorageKey: cursor ? { gt: cursor } : { not: null },
            },
            select: { resumeStorageKey: true },
            orderBy: { resumeStorageKey: "asc" },
            take: 500,
          });
        for (const row of batch) references.push(row.resumeStorageKey!);
        if (batch.length < 500) break;
        cursor = batch[batch.length - 1].resumeStorageKey!;
      }
      return { references, thresholds };
    },
    { isolationLevel: "RepeatableRead" },
  );

  return {
    thresholds,
    resumes: await resumeCounts(privateResumeDirectory(), references),
  };
}

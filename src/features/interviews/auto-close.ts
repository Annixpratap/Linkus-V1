import { db } from "@/lib/db";

// Owner decision 2026-12-15 (ADR 0076): an interview still in progress one hour
// after its scheduled end is closed as completed, so the interviewer can still
// submit an evaluation. Runs on read; the guarded UPDATE makes concurrent
// callers close each session once. Audited under the session's interviewer
// with a distinct action so it is never mistaken for a manual completion.
export const AUTO_CLOSE_GRACE_MINUTES = 60;

export async function closeOverdueInterviews() {
  // Cheap check first so ordinary page loads open no transaction.
  const due = await db.interviewSession.findFirst({
    where: { status: "IN_PROGRESS", endsAt: { lte: new Date(Date.now() - AUTO_CLOSE_GRACE_MINUTES * 60_000) } },
    select: { id: true },
  });
  if (!due) return 0;
  return db.$transaction(async (tx) => {
    // One closer at a time; concurrent callers skip instead of queueing.
    const [{ locked }] = await tx.$queryRaw<{ locked: boolean }[]>`
      SELECT pg_try_advisory_xact_lock(hashtext('linkus:interview-auto-close')) AS locked`;
    if (!locked) return 0;
    const closed = await tx.$queryRaw<{ id: string; interviewerId: string }[]>`
      UPDATE "InterviewSession"
      SET "status" = 'COMPLETED', "meetingUrl" = NULL, "updatedAt" = clock_timestamp()
      WHERE "id" IN (
        SELECT "id" FROM "InterviewSession"
        WHERE "status" = 'IN_PROGRESS'
          AND "endsAt" <= clock_timestamp() - make_interval(mins => ${AUTO_CLOSE_GRACE_MINUTES}::int)
        ORDER BY "endsAt" LIMIT 100
      ) AND "status" = 'IN_PROGRESS'
      RETURNING "id", "interviewerId"`;
    if (closed.length)
      await tx.auditEvent.createMany({
        data: closed.map(({ id, interviewerId }) => ({
          actorId: interviewerId,
          action: "INTERVIEW_SESSION_AUTO_COMPLETED",
          targetId: id,
          detail: `Closed automatically ${AUTO_CLOSE_GRACE_MINUTES} minutes after the scheduled end`,
        })),
      });
    return closed.length;
  });
}

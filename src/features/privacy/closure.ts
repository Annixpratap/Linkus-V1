import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { AccessError, requireRole } from "@/features/identity/service";
import { sweepFileDeletions } from "@/features/candidate-profile/storage";
import { enqueueInterviewNotification } from "@/features/interviews/notifications";

export class PrivacyOperationError extends Error {}

const CLOSED_NAME = "Closed account";

// Close the account behind an open closure or erasure request. One transaction
// removes access, employer visibility, bookings, contact details, profile and
// practice. Finished quiz and interview records stay, without a name, until
// their retention period ends (ADR 0029).
export async function closeAccount(adminId: string, requestId: string, confirmEmail: string) {
  await requireRole(adminId, "ADMIN");
  const id = z.string().min(1).max(128).parse(requestId);
  const target = await db.privacyRequest.findUnique({ where: { id }, select: { userId: true } });
  if (!target) throw new AccessError();
  const userId = target.userId;
  if (userId === adminId)
    throw new PrivacyOperationError("Another administrator must close your account.");

  await db.$transaction(async (tx) => {
    // Same lock order as booking and application review: users, then records.
    for (const lock of [adminId, userId].sort())
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${lock} FOR UPDATE`;
    await tx.$queryRaw`SELECT "id" FROM "PrivacyRequest" WHERE "id" = ${id} FOR UPDATE`;
    const [request, user, admin] = await Promise.all([
      tx.privacyRequest.findUnique({ where: { id } }),
      tx.user.findUniqueOrThrow({ where: { id: userId }, include: { roles: true, profile: true } }),
      tx.user.findFirst({ where: { id: adminId, active: true, roles: { some: { role: "ADMIN" } } } }),
    ]);
    if (!admin || !request) throw new AccessError();
    if (request.status !== "OPEN" || !["ACCOUNT_CLOSURE", "ERASURE"].includes(request.kind))
      throw new PrivacyOperationError("Only an open closure or erasure request can close an account.");
    if (user.roles.some(({ role }) => role === "ADMIN"))
      throw new PrivacyOperationError("Remove administrator access before closing this account.");
    if (confirmEmail.trim().toLowerCase() !== user.email.toLowerCase())
      throw new PrivacyOperationError("The email does not match this account.");

    const sessions = await tx.interviewSession.findMany({
      where: {
        OR: [{ candidateId: userId }, { interviewerId: userId }],
        status: { in: ["SCHEDULED", "REASSIGNMENT_REQUIRED", "IN_PROGRESS", "NO_SHOW_REVIEW"] },
      },
      select: { id: true, candidateId: true, status: true, availabilityId: true },
      orderBy: { id: "asc" },
    });
    if (sessions.some(({ status }) => status === "IN_PROGRESS" || status === "NO_SHOW_REVIEW"))
      throw new PrivacyOperationError("Finish the interview in progress or its attendance review first.");
    for (const session of sessions) {
      const asCandidate = session.candidateId === userId;
      if (!asCandidate && session.status === "REASSIGNMENT_REQUIRED") continue;
      const status = asCandidate ? "CANCELLED" : "REASSIGNMENT_REQUIRED";
      const { count } = await tx.interviewSession.updateMany({
        where: { id: session.id, status: session.status },
        data: { status, meetingUrl: null },
      });
      if (!count) throw new PrivacyOperationError("An interview changed. Try again.");
      if (asCandidate && session.availabilityId)
        await tx.interviewAvailability.updateMany({
          where: { id: session.availabilityId, status: "BOOKED" },
          data: { status: "CANCELLED" },
        });
      await enqueueInterviewNotification(tx, session.id, status, id);
      await tx.auditEvent.create({
        data: {
          actorId: adminId,
          action: `INTERVIEW_SESSION_${status}`,
          targetId: session.id,
          detail: "A participant's account was closed",
        },
      });
    }
    await tx.interviewAvailability.updateMany({
      where: { interviewerId: userId, status: "OPEN" },
      data: { status: "CANCELLED" },
    });
    await tx.interviewNotification.deleteMany({
      where: { recipientId: userId, status: { in: ["PENDING", "RETRY"] } },
    });

    // Sharing locks the result first, so wait for any share already under way.
    await tx.$queryRaw`
      SELECT r.id FROM "Result" r JOIN "Attempt" a ON a.id = r."attemptId"
      WHERE a."userId" = ${userId} ORDER BY r.id FOR UPDATE OF r`;
    const now = new Date();
    const quizShares = { result: { attempt: { userId } } };
    await tx.resultShare.updateMany({ where: { ...quizShares, revokedAt: null }, data: { revokedAt: now } });
    await tx.resultShare.updateMany({ where: quizShares, data: { displayName: CLOSED_NAME } });
    await tx.interviewEvaluationShare.updateMany({
      where: { candidateId: userId, revokedAt: null },
      data: {
        revokedAt: now, listedAt: null, listingHeadline: null, listingProject: null,
        listingQuote: null, listingTranscript: Prisma.DbNull, listingQuizGrants: [],
      },
    });
    await tx.interviewEvaluationShare.updateMany({
      where: { candidateId: userId },
      data: { displayName: CLOSED_NAME },
    });

    await tx.organizationMembership.updateMany({ where: { userId }, data: { active: false } });
    await tx.interviewerApplication.updateMany({
      where: { userId },
      data: { status: "REJECTED", reason: "Account closed", profileUrl: "", references: "Removed" },
    });
    await tx.practiceSession.deleteMany({ where: { userId } });
    await tx.practiceBudget.deleteMany({ where: { userId } });
    if (user.profile?.resumeStorageKey)
      await tx.fileDeletion.createMany({
        data: { storageKey: user.profile.resumeStorageKey },
        skipDuplicates: true,
      });
    await tx.candidateProfile.deleteMany({ where: { userId } });

    await tx.privacyRequest.updateMany({
      where: { userId, status: "OPEN" },
      data: { status: "FULFILLED", resolvedAt: now, resolvedById: adminId, response: "Account closed" },
    });
    await tx.privacyRequest.updateMany({ where: { userId }, data: { details: null } });
    await tx.user.update({
      where: { id: userId },
      data: {
        active: false,
        name: CLOSED_NAME,
        email: `closed-${randomUUID()}@account.invalid`,
        clerkUserId: null,
        githubId: null,
      },
    });
    await tx.auditEvent.create({
      data: { actorId: adminId, action: "ACCOUNT_CLOSED", targetId: id, detail: request.kind },
    });
  }, { timeout: 15_000 });

  // The queued row is retried hourly if this attempt fails.
  await sweepFileDeletions().catch(() => {
    console.error(JSON.stringify({ event: "file_deletion_deferred" }));
  });
}

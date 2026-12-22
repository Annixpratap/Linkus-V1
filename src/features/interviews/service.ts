import { db } from "@/lib/db";
import { AccessError } from "@/features/identity/service";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { closeOverdueInterviews } from "./auto-close";
import { LocalTimeError, localDateTimeToInstant } from "./time";
import { enqueueInterviewNotification } from "./notifications";

const SESSION_MINUTES = 60;
const LIST_LIMIT = 100;
const CHANGE_CUTOFF_MS = 24 * 60 * 60 * 1000;
const NO_SHOW_GRACE_MS = 15 * 60 * 1000;
const ACTIVE_SESSION_STATUSES = [
  "SCHEDULED",
  "IN_PROGRESS",
  "REASSIGNMENT_REQUIRED",
  "NO_SHOW_REVIEW",
] as const;

const publishInput = z
  .object({
    domainId: z.string().trim().min(1).max(128),
    localStartsAt: z.string().trim().min(1).max(16),
    timeZone: z.string().trim().min(1).max(100),
  })
  .strict();

export class InterviewInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InterviewInputError";
  }
}

type Transaction = Prisma.TransactionClient;

async function lockUsers(tx: Transaction, userIds: string[]) {
  for (const id of [...new Set(userIds)].sort()) {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${id} FOR UPDATE`;
  }
}

async function requireActiveUser(tx: Transaction, userId: string) {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { id: true, active: true, roles: { select: { role: true } } },
  });
  if (!user?.active) throw new AccessError();
  return user;
}

async function requireActiveCandidate(tx: Transaction, userId: string) {
  const user = await requireActiveUser(tx, userId);
  if (!user.roles.some(({ role }) => role === "CANDIDATE")) {
    throw new AccessError();
  }
}

async function lockApprovedApplication(
  tx: Transaction,
  userId: string,
  domainId: string,
) {
  const application = await tx.interviewerApplication.findUnique({
    where: { userId_domainId: { userId, domainId } },
    select: { id: true },
  });
  if (!application) throw new AccessError("Domain approval required");

  await tx.$queryRaw`
    SELECT "id" FROM "InterviewerApplication"
    WHERE "id" = ${application.id}
    FOR UPDATE
  `;

  const current = await tx.interviewerApplication.findUnique({
    where: { id: application.id },
    select: { status: true },
  });
  if (current?.status !== "APPROVED") {
    throw new AccessError("Domain approval required");
  }
}

async function databaseNow(tx: Transaction) {
  const [clock] = await tx.$queryRaw<{ now: Date }[]>`
    SELECT clock_timestamp() AS now
  `;
  return clock.now;
}

function toInputError(error: unknown): never {
  if (error instanceof LocalTimeError) {
    throw new InterviewInputError(error.message);
  }
  throw error;
}

function isUniqueConstraintError(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

function busyOverlapWhere(
  interviewerId: string,
  candidateId: string | undefined,
  startsAt: Date,
  endsAt: Date,
) {
  return {
    status: { in: [...ACTIVE_SESSION_STATUSES] },
    startsAt: { lt: endsAt },
    endsAt: { gt: startsAt },
    OR: [
      { interviewerId },
      ...(candidateId ? [{ candidateId }] : []),
    ],
  };
}

export async function publishAvailability(userId: string, input: unknown) {
  const data = publishInput.parse(input);
  let local: ReturnType<typeof localDateTimeToInstant>;
  try {
    local = localDateTimeToInstant(data.localStartsAt, data.timeZone);
  } catch (error) {
    toInputError(error);
  }
  const startsAt = local.instant;
  const endsAt = new Date(startsAt.getTime() + SESSION_MINUTES * 60_000);

  try {
    return await db.$transaction(async (tx) => {
      await lockUsers(tx, [userId]);
      await requireActiveUser(tx, userId);
      await lockApprovedApplication(tx, userId, data.domainId);

      const domain = await tx.domain.findUnique({
        where: { id: data.domainId },
        select: { id: true },
      });
      if (!domain) throw new AccessError();

      const now = await databaseNow(tx);
      if (startsAt <= now) {
        throw new InterviewInputError("Choose a time in the future.");
      }

      const [openAvailability, bookedSession] = await Promise.all([
        tx.interviewAvailability.findFirst({
          where: {
            interviewerId: userId,
            status: { in: ["OPEN", "BOOKED"] },
            startsAt: { lt: endsAt },
            endsAt: { gt: startsAt },
          },
          select: { id: true },
        }),
        tx.interviewSession.findFirst({
          where: busyOverlapWhere(userId, undefined, startsAt, endsAt),
          select: { id: true },
        }),
      ]);
      if (openAvailability || bookedSession) {
        throw new InterviewInputError(
          "This time overlaps another availability slot or interview.",
        );
      }

      const slot = await tx.interviewAvailability.create({
        data: {
          interviewerId: userId,
          domainId: data.domainId,
          startsAt,
          endsAt,
          timeZone: local.timeZone,
          status: "OPEN",
        },
        select: {
          id: true,
          startsAt: true,
          timeZone: true,
          status: true,
          domain: { select: { name: true } },
        },
      });
      await tx.auditEvent.create({
        data: {
          actorId: userId,
          action: "INTERVIEW_AVAILABILITY_PUBLISHED",
          targetId: slot.id,
          detail: "One-time interview availability published",
        },
      });
      return {
        id: slot.id,
        domainName: slot.domain.name,
        startsAt: slot.startsAt.toISOString(),
        timeZone: slot.timeZone,
        status: slot.status,
      };
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new InterviewInputError(
        "An availability slot already exists at this time.",
      );
    }
    throw error;
  }
}

export async function cancelAvailability(
  userId: string,
  availabilityId: string,
) {
  const id = z.string().trim().min(1).max(128).parse(availabilityId);
  return db.$transaction(async (tx) => {
    await lockUsers(tx, [userId]);
    await requireActiveUser(tx, userId);

    const slot = await tx.interviewAvailability.findFirst({
      where: { id, interviewerId: userId, status: "OPEN" },
      select: { id: true, domainId: true },
    });
    if (!slot) throw new AccessError();

    const updated = await tx.interviewAvailability.updateMany({
      where: { id: slot.id, interviewerId: userId, status: "OPEN" },
      data: { status: "CANCELLED" },
    });
    if (updated.count !== 1) throw new AccessError();

    await tx.auditEvent.create({
      data: {
        actorId: userId,
        action: "INTERVIEW_AVAILABILITY_CANCELLED",
        targetId: slot.id,
        detail: "Open interview availability cancelled",
      },
    });
  });
}

export async function bookInterview(userId: string, availabilityId: string) {
  const id = z.string().trim().min(1).max(128).parse(availabilityId);

  // Read the lock participants first. The row is re-read after all user locks
  // are held, so a simultaneous cancellation or booking cannot be trusted here.
  const lockTarget = await db.interviewAvailability.findUnique({
    where: { id },
    select: { interviewerId: true },
  });
  if (!lockTarget) throw new AccessError();

  try {
    return await db.$transaction(async (tx) => {
      await lockUsers(tx, [userId, lockTarget.interviewerId]);
      await requireActiveCandidate(tx, userId);
      const interviewer = await requireActiveUser(
        tx,
        lockTarget.interviewerId,
      );
      if (interviewer.id === userId) throw new AccessError();

      const slot = await tx.interviewAvailability.findUnique({
        where: { id },
        select: {
          id: true,
          interviewerId: true,
          domainId: true,
          startsAt: true,
          endsAt: true,
          timeZone: true,
          status: true,
          domain: { select: { name: true } },
        },
      });
      if (
        !slot ||
        slot.status !== "OPEN" ||
        slot.interviewerId !== lockTarget.interviewerId
      ) {
        throw new AccessError();
      }

      await lockApprovedApplication(tx, slot.interviewerId, slot.domainId);
      const domain = await tx.domain.findUnique({
        where: { id: slot.domainId },
        select: { id: true },
      });
      if (!domain) throw new AccessError();

      const now = await databaseNow(tx);
      if (slot.startsAt <= now) throw new AccessError();
      if (
        slot.endsAt.getTime() - slot.startsAt.getTime() !==
        SESSION_MINUTES * 60_000
      ) {
        throw new InterviewInputError("This interview time is unavailable.");
      }

      const overlap = await tx.interviewSession.findFirst({
        where: busyOverlapWhere(
          slot.interviewerId,
          userId,
          slot.startsAt,
          slot.endsAt,
        ),
        select: { id: true },
      });
      if (overlap) {
        throw new InterviewInputError(
          "You or the interviewer already has an overlapping session.",
        );
      }

      const reservation = await tx.interviewAvailability.updateMany({
        where: {
          id: slot.id,
          status: "OPEN",
          startsAt: { gt: now },
        },
        data: { status: "BOOKED" },
      });
      if (reservation.count !== 1) throw new AccessError();

      const session = await tx.interviewSession.create({
        data: {
          candidateId: userId,
          interviewerId: slot.interviewerId,
          domainId: slot.domainId,
          startsAt: slot.startsAt,
          endsAt: slot.endsAt,
          durationMinutes: SESSION_MINUTES,
          status: "SCHEDULED",
          availabilityId: slot.id,
        },
        select: { id: true, startsAt: true },
      });
      await enqueueInterviewNotification(tx, session.id, "BOOKED", slot.id);
      await tx.auditEvent.create({
        data: {
          actorId: userId,
          action: "INTERVIEW_SESSION_BOOKED",
          targetId: session.id,
          detail: "Interview session booked",
        },
      });
      return {
        id: session.id,
        domainName: slot.domain.name,
        startsAt: session.startsAt.toISOString(),
        timeZone: slot.timeZone,
      };
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new InterviewInputError("This interview time was just booked.");
    }
    throw error;
  }
}

export async function professionalAvailability(userId: string) {
  const professional = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, active: true },
  });
  if (!professional?.active) throw new AccessError();

  const [clock] = await db.$queryRaw<{ now: Date }[]>`
    SELECT clock_timestamp() AS now
  `;
  const slots = await db.interviewAvailability.findMany({
    where: { interviewerId: userId, startsAt: { gt: clock.now } },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    take: LIST_LIMIT,
    select: {
      id: true,
      startsAt: true,
      timeZone: true,
      status: true,
      domain: { select: { name: true } },
    },
  });
  return slots;
}

export async function candidateAvailability(userId: string) {
  const candidate = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      active: true,
      roles: { select: { role: true } },
    },
  });
  if (
    !candidate?.active ||
    !candidate.roles.some(({ role }) => role === "CANDIDATE")
  ) {
    throw new AccessError();
  }

  const slots = await db.$queryRaw<
    {
      id: string;
      domainName: string;
      interviewerName: string;
      startsAt: Date;
      timeZone: string;
    }[]
  >`
    SELECT availability."id",
           domain."name" AS "domainName",
           interviewer."name" AS "interviewerName",
           availability."startsAt",
           availability."timeZone"
    FROM "InterviewAvailability" AS availability
    INNER JOIN "User" AS interviewer
      ON interviewer."id" = availability."interviewerId"
     AND interviewer."active" = TRUE
    INNER JOIN "Domain" AS domain
      ON domain."id" = availability."domainId"
    INNER JOIN "InterviewerApplication" AS application
      ON application."userId" = availability."interviewerId"
     AND application."domainId" = availability."domainId"
     AND application."status" = 'APPROVED'
    WHERE availability."status" = 'OPEN'
      AND availability."startsAt" > clock_timestamp()
    ORDER BY availability."startsAt" ASC, availability."id" ASC
    LIMIT ${LIST_LIMIT}
  `;

  return slots.map((slot) => ({
    id: slot.id,
    domain: { name: slot.domainName },
    interviewer: { name: slot.interviewerName },
    startsAt: slot.startsAt,
    timeZone: slot.timeZone,
  }));
}

type SessionState = {
  id: string;
  candidateId: string;
  interviewerId: string;
  domainId: string;
  startsAt: Date;
  endsAt: Date;
  status: string;
  rescheduleCount: number;
  availabilityId: string | null;
};

async function lockSession(tx: Transaction, sessionId: string) {
  await tx.$queryRaw`SELECT "id" FROM "InterviewSession" WHERE "id" = ${sessionId} FOR UPDATE`;
  return tx.interviewSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      candidateId: true,
      interviewerId: true,
      domainId: true,
      startsAt: true,
      endsAt: true,
      status: true,
      rescheduleCount: true,
      availabilityId: true,
    },
  });
}

async function getSessionLockTarget(sessionId: string) {
  const session = await db.interviewSession.findUnique({
    where: { id: sessionId },
    select: { candidateId: true, interviewerId: true, domainId: true },
  });
  if (!session) throw new AccessError();
  return session;
}

function requireParticipant(session: SessionState, userId: string) {
  if (session.candidateId !== userId && session.interviewerId !== userId) {
    throw new AccessError();
  }
  return session.interviewerId === userId ? "INTERVIEWER" : "CANDIDATE";
}

async function requireCanChange(tx: Transaction, session: SessionState) {
  if (session.status !== "SCHEDULED") {
    throw new InterviewInputError("Only scheduled interviews can be changed.");
  }
  const now = await databaseNow(tx);
  if (session.startsAt.getTime() - now.getTime() < CHANGE_CUTOFF_MS) {
    throw new InterviewInputError(
      "Changes must be made at least 24 hours before the interview.",
    );
  }
  return now;
}

export async function cancelInterview(userId: string, sessionId: string) {
  const id = z.string().trim().min(1).max(128).parse(sessionId);
  const target = await getSessionLockTarget(id);
  return db.$transaction(async (tx) => {
    await lockUsers(tx, [userId, target.candidateId, target.interviewerId]);
    await requireActiveUser(tx, userId);
    const session = await lockSession(tx, id);
    if (!session) throw new AccessError();
    requireParticipant(session, userId);
    await requireCanChange(tx, session);

    await tx.interviewSession.update({
      where: { id },
      data: { status: "CANCELLED", meetingUrl: null },
    });
    await enqueueInterviewNotification(tx, id, "CANCELLED", session.availabilityId ?? session.startsAt.toISOString());
    if (session.availabilityId) {
      await tx.interviewAvailability.updateMany({
        where: { id: session.availabilityId, status: "BOOKED" },
        data: { status: "CANCELLED" },
      });
    }
    await tx.auditEvent.create({
      data: {
        actorId: userId,
        action: "INTERVIEW_SESSION_CANCELLED",
        targetId: id,
        detail: `Cancelled scheduled interview at ${session.startsAt.toISOString()}`,
      },
    });
  });
}

export async function rescheduleInterview(
  userId: string,
  sessionId: string,
  newAvailabilityId: string,
) {
  const id = z.string().trim().min(1).max(128).parse(sessionId);
  const availabilityId = z.string().trim().min(1).max(128).parse(newAvailabilityId);
  const [target, newSlotTarget] = await Promise.all([
    getSessionLockTarget(id),
    db.interviewAvailability.findUnique({
      where: { id: availabilityId },
      select: { interviewerId: true, domainId: true },
    }),
  ]);
  if (!newSlotTarget) throw new AccessError();

  return db.$transaction(async (tx) => {
    await lockUsers(tx, [
      userId,
      target.candidateId,
      target.interviewerId,
      newSlotTarget.interviewerId,
    ]);
    await requireActiveUser(tx, userId);
    const approvalsToLock = [
      { userId: target.interviewerId, domainId: target.domainId },
      { userId: newSlotTarget.interviewerId, domainId: newSlotTarget.domainId },
    ].sort((left, right) => left.userId.localeCompare(right.userId));
    for (const approval of approvalsToLock) {
      await lockApprovedApplication(tx, approval.userId, approval.domainId);
    }
    const session = await lockSession(tx, id);
    if (!session) throw new AccessError();
    const actorRole = requireParticipant(session, userId);
    await requireCanChange(tx, session);
    if (session.rescheduleCount >= 1) {
      throw new InterviewInputError("This interview has already been rescheduled once.");
    }

    const slot = await tx.interviewAvailability.findUnique({
      where: { id: availabilityId },
      select: {
        id: true,
        interviewerId: true,
        domainId: true,
        startsAt: true,
        endsAt: true,
        status: true,
        timeZone: true,
      },
    });
    if (
      !slot ||
      slot.interviewerId !== newSlotTarget.interviewerId ||
      slot.status !== "OPEN" ||
      slot.domainId !== session.domainId
    ) {
      throw new InterviewInputError("Choose an open time in the same domain.");
    }
    if (actorRole === "INTERVIEWER" && slot.interviewerId !== userId) {
      throw new AccessError();
    }
    const nextInterviewer = await requireActiveUser(tx, slot.interviewerId);
    if (slot.interviewerId === session.candidateId) throw new AccessError();
    await lockApprovedApplication(tx, slot.interviewerId, slot.domainId);

    const now = await databaseNow(tx);
    if (slot.startsAt <= now || slot.endsAt.getTime() - slot.startsAt.getTime() !== SESSION_MINUTES * 60_000) {
      throw new InterviewInputError("Choose a future 60-minute time.");
    }
    const overlap = await tx.interviewSession.findFirst({
      where: {
        ...busyOverlapWhere(slot.interviewerId, session.candidateId, slot.startsAt, slot.endsAt),
        id: { not: id },
      },
      select: { id: true },
    });
    if (overlap) {
      throw new InterviewInputError("You or the interviewer already has an overlapping session.");
    }
    const reserved = await tx.interviewAvailability.updateMany({
      where: { id: slot.id, status: "OPEN", startsAt: { gt: now } },
      data: { status: "BOOKED" },
    });
    if (reserved.count !== 1) throw new InterviewInputError("This time was just booked.");

    if (session.availabilityId) {
      await tx.interviewAvailability.updateMany({
        where: { id: session.availabilityId, status: "BOOKED" },
        data: { status: "CANCELLED" },
      });
    }
    await tx.interviewSession.update({
      where: { id },
      data: {
        interviewerId: slot.interviewerId,
        startsAt: slot.startsAt,
        endsAt: slot.endsAt,
        meetingUrl: null,
        availabilityId: slot.id,
        rescheduleCount: { increment: 1 },
      },
    });
    await enqueueInterviewNotification(tx, id, "RESCHEDULED", slot.id);
    await tx.auditEvent.create({
      data: {
        actorId: userId,
        action: "INTERVIEW_SESSION_RESCHEDULED",
        targetId: id,
        detail: JSON.stringify({
          oldStartsAt: session.startsAt.toISOString(),
          newStartsAt: slot.startsAt.toISOString(),
          oldAvailabilityId: session.availabilityId,
          newAvailabilityId: slot.id,
          oldInterviewerId: session.interviewerId,
          newInterviewerId: nextInterviewer.id,
        }),
      },
    });
  });
}

export async function startInterview(userId: string, sessionId: string) {
  return transitionInterview(userId, sessionId, "START");
}

export async function completeInterview(userId: string, sessionId: string) {
  return transitionInterview(userId, sessionId, "COMPLETE");
}

async function transitionInterview(
  userId: string,
  sessionId: string,
  transition: "START" | "COMPLETE",
) {
  const id = z.string().trim().min(1).max(128).parse(sessionId);
  const target = await getSessionLockTarget(id);
  return db.$transaction(async (tx) => {
    await lockUsers(tx, [userId, target.interviewerId]);
    await requireActiveUser(tx, userId);
    await lockApprovedApplication(tx, userId, target.domainId);
    const session = await lockSession(tx, id);
    if (!session || session.interviewerId !== userId) throw new AccessError();
    const now = await databaseNow(tx);
    if (transition === "START") {
      if (session.status !== "SCHEDULED" || now < session.startsAt || now >= session.endsAt) {
        throw new InterviewInputError("This interview cannot be started at this time.");
      }
      if (await tx.interviewConflict.findFirst({ where: { sessionId: id, status: "OPEN" }, select: { id: true } })) {
        throw new InterviewInputError("An operator must review the declared conflict before this interview can start.");
      }
      await tx.interviewSession.update({ where: { id }, data: { status: "IN_PROGRESS" } });
    } else {
      if (session.status !== "IN_PROGRESS") {
        throw new InterviewInputError("Only an in-progress interview can be completed.");
      }
      await tx.interviewSession.update({ where: { id }, data: { status: "COMPLETED", meetingUrl: null } });
    }
    await tx.auditEvent.create({
      data: {
        actorId: userId,
        action: transition === "START" ? "INTERVIEW_SESSION_STARTED" : "INTERVIEW_SESSION_COMPLETED",
        targetId: id,
        detail: transition === "START" ? "Interviewer marked session in progress" : "Interviewer marked session completed",
      },
    });
  });
}

export async function reportInterviewNoShow(userId: string, sessionId: string) {
  const id = z.string().trim().min(1).max(128).parse(sessionId);
  const target = await getSessionLockTarget(id);
  return db.$transaction(async (tx) => {
    await lockUsers(tx, [userId, target.candidateId, target.interviewerId]);
    await requireActiveUser(tx, userId);
    if (userId === target.interviewerId) {
      await lockApprovedApplication(tx, userId, target.domainId);
    }
    const session = await lockSession(tx, id);
    if (!session) throw new AccessError();
    requireParticipant(session, userId);
    if (session.status !== "SCHEDULED") throw new InterviewInputError("This interview is not awaiting attendance.");
    const now = await databaseNow(tx);
    if (now.getTime() < session.startsAt.getTime() + NO_SHOW_GRACE_MS) {
      throw new InterviewInputError("A no-show can be reported after the 15-minute grace period.");
    }
    await tx.interviewSession.update({ where: { id }, data: { status: "NO_SHOW_REVIEW", meetingUrl: null } });
    await enqueueInterviewNotification(tx, id, "NO_SHOW_REVIEW", session.startsAt.toISOString());
    await tx.auditEvent.create({
      data: {
        actorId: userId,
        action: "INTERVIEW_NO_SHOW_REPORTED",
        targetId: id,
        detail: "Participant requested operator review; no fault assigned",
      },
    });
  });
}

export async function resolveInterviewNoShow(
  userId: string,
  sessionId: string,
  outcome: string,
) {
  const id = z.string().trim().min(1).max(128).parse(sessionId);
  const decision = z.enum(["CANDIDATE_NO_SHOW", "INTERVIEWER_NO_SHOW", "NO_FAULT_FOUND", "INCONCLUSIVE"]).parse(outcome);
  return db.$transaction(async (tx) => {
    await lockUsers(tx, [userId]);
    const operator = await requireActiveUser(tx, userId);
    if (!operator.roles.some(({ role }) => role === "ADMIN")) throw new AccessError();
    const session = await lockSession(tx, id);
    if (!session || session.status !== "NO_SHOW_REVIEW") throw new AccessError();
    await tx.interviewSession.update({
      where: { id },
      data: { status: "NO_SHOW_RECORDED", noShowOutcome: decision, meetingUrl: null },
    });
    await enqueueInterviewNotification(tx, id, "NO_SHOW_RECORDED", decision);
    await tx.auditEvent.create({
      data: {
        actorId: userId,
        action: "INTERVIEW_NO_SHOW_RESOLVED",
        targetId: id,
        detail: `Operator recorded ${decision}; no automatic penalty applied`,
      },
    });
  });
}

async function listParticipantSessions(userId: string, participant: "candidateId" | "interviewerId") {
  await closeOverdueInterviews();
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { active: true, roles: { select: { role: true } } },
  });
  if (!user?.active) throw new AccessError();
  if (participant === "candidateId" && !user.roles.some(({ role }) => role === "CANDIDATE")) throw new AccessError();
  const now = await db.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
  const sessions = await db.interviewSession.findMany({
    where: {
      [participant]: userId,
      OR: [
        { startsAt: { gt: now[0].now }, status: "SCHEDULED" },
        { status: "REASSIGNMENT_REQUIRED" },
        { startsAt: { gte: new Date(now[0].now.getTime() - 60 * 60 * 1000) }, status: { in: ["SCHEDULED", "IN_PROGRESS", "NO_SHOW_REVIEW"] } },
        { status: "IN_PROGRESS" },
        { status: "NO_SHOW_REVIEW" },
      ],
    },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    take: LIST_LIMIT,
    select: {
      id: true,
      startsAt: true,
      endsAt: true,
      status: true,
      rescheduleCount: true,
      domainId: true,
      meetingUrl: true,
      domain: { select: { name: true } },
      availability: { select: { timeZone: true } },
      candidate: participant === "interviewerId" ? { select: { name: true } } : false,
      interviewer: participant === "candidateId" ? { select: { name: true } } : false,
      conflicts: participant === "interviewerId" ? { where: { declarerId: userId }, select: { status: true } } : false,
      _count: { select: { conflicts: { where: { blocking: true } } } },
    },
  });
  const approvedDomainIds = participant === "interviewerId"
    ? new Set((await db.interviewerApplication.findMany({
        where: { userId, status: "APPROVED", domainId: { in: [...new Set(sessions.map(({ domainId }) => domainId))] } },
        select: { domainId: true },
      })).map(({ domainId }) => domainId))
    : new Set<string>();
  return sessions.map((session) => ({
    id: session.id,
    startsAt: session.startsAt,
    endsAt: session.endsAt,
    status: session.status,
    rescheduleCount: session.rescheduleCount,
    domainName: session.domain.name,
    otherParticipant:
      participant === "candidateId"
        ? session.interviewer && "name" in session.interviewer
          ? session.interviewer.name
          : "Interviewer"
        : session.candidate && "name" in session.candidate
          ? session.candidate.name
          : "Candidate",
    timeZone: session.availability?.timeZone ?? "UTC",
    meetingUrl:
      (session.status === "SCHEDULED" || session.status === "IN_PROGRESS") &&
      (participant === "candidateId" || approvedDomainIds.has(session.domainId))
        ? session.meetingUrl
        : null,
    canManageMeeting: participant === "interviewerId" && approvedDomainIds.has(session.domainId),
    canReviewProfile: participant === "interviewerId" && approvedDomainIds.has(session.domainId)
      && ["SCHEDULED", "IN_PROGRESS"].includes(session.status)
      && session._count.conflicts === 0,
    canChange:
      session.status === "SCHEDULED" &&
      session.startsAt.getTime() - now[0].now.getTime() >= CHANGE_CUTOFF_MS,
    canReportNoShow:
      session.status === "SCHEDULED" &&
      now[0].now.getTime() >= session.startsAt.getTime() + NO_SHOW_GRACE_MS,
    canStart:
      session.status === "SCHEDULED" && session._count.conflicts === 0 &&
      now[0].now >= session.startsAt && now[0].now < session.endsAt,
    canDeclareConflict: participant === "interviewerId" && session.status === "SCHEDULED" && !(Array.isArray(session.conflicts) && session.conflicts.some(({ status }) => status === "OPEN")),
    conflictPending: participant === "interviewerId" && Array.isArray(session.conflicts) && session.conflicts.some(({ status }) => status === "OPEN"),
  }));
}

function allowedMeetingHosts() {
  return new Set(
    (process.env.INTERVIEW_MEETING_ALLOWED_HOSTS ?? "")
      .split(",")
      .map((host) => host.trim().toLowerCase())
      .filter((host) => /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(host)),
  );
}

export async function setInterviewMeetingUrl(userId: string, sessionId: string, inputUrl: string) {
  const id = z.string().trim().min(1).max(128).parse(sessionId);
  const rawUrl = z.string().trim().max(2048).parse(inputUrl);
  let url: URL | null = null;
  if (rawUrl) {
    try {
      url = new URL(rawUrl);
    } catch {
      throw new InterviewInputError("Enter a valid meeting URL from an approved host.");
    }
  }
  const hosts = allowedMeetingHosts();
  if (url && (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.hash ||
    (url.port && url.port !== "443") ||
    !hosts.has(url.hostname.toLowerCase())
  )) {
    throw new InterviewInputError("This meeting host is not enabled for the project.");
  }
  const target = await getSessionLockTarget(id);
  return db.$transaction(async (tx) => {
    await lockUsers(tx, [userId, target.interviewerId]);
    await requireActiveUser(tx, userId);
    await lockApprovedApplication(tx, userId, target.domainId);
    const session = await lockSession(tx, id);
    if (!session || session.interviewerId !== userId) throw new AccessError();
    if (session.status !== "SCHEDULED" && session.status !== "IN_PROGRESS") throw new AccessError();
    await tx.interviewSession.update({ where: { id }, data: { meetingUrl: url?.toString() ?? null } });
    const [clock] = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
    await enqueueInterviewNotification(tx, id, "MEETING_LINK_UPDATED", clock.now.toISOString());
    await tx.auditEvent.create({
      data: {
        actorId: userId,
        action: "INTERVIEW_MEETING_LINK_UPDATED",
        targetId: id,
        detail: url
          ? `Meeting link updated for approved host ${url.hostname.toLowerCase()}`
          : "Meeting link removed",
      },
    });
  });
}

export function candidateSessions(userId: string) {
  return listParticipantSessions(userId, "candidateId");
}

export function professionalSessions(userId: string) {
  return listParticipantSessions(userId, "interviewerId");
}

export async function interviewerTotals(userId: string) {
  await closeOverdueInterviews();
  return db.$transaction(async (tx) => {
    await requireActiveUser(tx, userId);
    const totals = await tx.interviewSession.groupBy({
      by: ["status"],
      where: { interviewerId: userId, status: { in: ["SCHEDULED", "IN_PROGRESS", "COMPLETED"] } },
      _count: true,
    });
    const count = (status: string) => totals.find(row => row.status === status)?._count ?? 0;
    return { booked: count("SCHEDULED") + count("IN_PROGRESS"), completed: count("COMPLETED") };
  });
}

export async function pendingNoShowReviews(userId: string) {
  const operator = await db.user.findUnique({
    where: { id: userId },
    select: { active: true, roles: { select: { role: true } } },
  });
  if (!operator?.active || !operator.roles.some(({ role }) => role === "ADMIN")) {
    throw new AccessError();
  }
  return db.interviewSession.findMany({
    where: { status: "NO_SHOW_REVIEW" },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    take: LIST_LIMIT,
    select: {
      id: true,
      startsAt: true,
      domain: { select: { name: true } },
      candidate: { select: { name: true } },
      interviewer: { select: { name: true } },
    },
  });
}

export async function pendingReassignments(userId: string) {
  const operator = await db.user.findUnique({
    where: { id: userId },
    select: { active: true, roles: { select: { role: true } } },
  });
  if (!operator?.active || !operator.roles.some(({ role }) => role === "ADMIN")) throw new AccessError();
  return db.interviewSession.findMany({
    where: { status: "REASSIGNMENT_REQUIRED" },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    take: LIST_LIMIT,
    select: {
      id: true,
      startsAt: true,
      domain: { select: { name: true } },
      candidate: { select: { name: true } },
      availability: { select: { timeZone: true } },
    },
  });
}

export async function approvedOpenAvailabilityForOperator(userId: string) {
  const operator = await db.user.findUnique({
    where: { id: userId },
    select: { active: true, roles: { select: { role: true } } },
  });
  if (!operator?.active || !operator.roles.some(({ role }) => role === "ADMIN")) throw new AccessError();
  return db.$queryRaw<{ id: string; domainName: string; interviewerName: string; startsAt: Date; timeZone: string }[]>`
    SELECT availability."id", domain."name" AS "domainName",
           interviewer."name" AS "interviewerName", availability."startsAt", availability."timeZone"
    FROM "InterviewAvailability" AS availability
    INNER JOIN "User" AS interviewer ON interviewer."id" = availability."interviewerId" AND interviewer."active" = TRUE
    INNER JOIN "Domain" AS domain ON domain."id" = availability."domainId"
    INNER JOIN "InterviewerApplication" AS application
      ON application."userId" = availability."interviewerId"
     AND application."domainId" = availability."domainId"
     AND application."status" = 'APPROVED'
    WHERE availability."status" = 'OPEN' AND availability."startsAt" > clock_timestamp()
    ORDER BY availability."startsAt" ASC, availability."id" ASC
    LIMIT ${LIST_LIMIT}
  `;
}

export async function reassignInterview(userId: string, sessionId: string, newAvailabilityId: string) {
  const id = z.string().trim().min(1).max(128).parse(sessionId);
  const availabilityId = z.string().trim().min(1).max(128).parse(newAvailabilityId);
  const [slotTarget, sessionTarget] = await Promise.all([
    db.interviewAvailability.findUnique({ where: { id: availabilityId }, select: { interviewerId: true } }),
    getSessionLockTarget(id),
  ]);
  if (!slotTarget) throw new AccessError();
  return db.$transaction(async (tx) => {
    await lockUsers(tx, [userId, sessionTarget.candidateId, sessionTarget.interviewerId, slotTarget.interviewerId]);
    const operator = await requireActiveUser(tx, userId);
    if (!operator.roles.some(({ role }) => role === "ADMIN")) throw new AccessError();
    const session = await lockSession(tx, id);
    if (!session || session.status !== "REASSIGNMENT_REQUIRED") throw new AccessError();
    const slot = await tx.interviewAvailability.findUnique({
      where: { id: availabilityId },
      select: { id: true, interviewerId: true, domainId: true, startsAt: true, endsAt: true, status: true },
    });
    if (!slot || slot.interviewerId !== slotTarget.interviewerId || slot.domainId !== session.domainId || slot.status !== "OPEN") {
      throw new InterviewInputError("Choose an open slot in the same domain.");
    }
    await requireActiveUser(tx, slot.interviewerId);
    await lockApprovedApplication(tx, slot.interviewerId, slot.domainId);
    const now = await databaseNow(tx);
    if (slot.startsAt <= now || slot.endsAt.getTime() - slot.startsAt.getTime() !== SESSION_MINUTES * 60_000) {
      throw new InterviewInputError("Choose a future 60-minute time.");
    }
    const overlap = await tx.interviewSession.findFirst({
      where: { ...busyOverlapWhere(slot.interviewerId, session.candidateId, slot.startsAt, slot.endsAt), id: { not: id } },
      select: { id: true },
    });
    if (overlap) throw new InterviewInputError("The candidate or interviewer has an overlapping session.");
    const reserved = await tx.interviewAvailability.updateMany({
      where: { id: slot.id, status: "OPEN", startsAt: { gt: now } },
      data: { status: "BOOKED" },
    });
    if (reserved.count !== 1) throw new InterviewInputError("This time was just booked.");
    if (session.availabilityId) {
      await tx.interviewAvailability.updateMany({
        where: { id: session.availabilityId, status: "BOOKED" },
        data: { status: "CANCELLED" },
      });
    }
    await tx.interviewSession.update({
      where: { id },
      data: { interviewerId: slot.interviewerId, startsAt: slot.startsAt, endsAt: slot.endsAt, availabilityId: slot.id, meetingUrl: null, status: "SCHEDULED" },
    });
    await tx.interviewConflict.updateMany({ where: { sessionId: id, status: "RECUSED", blocking: true }, data: { blocking: false } });
    await enqueueInterviewNotification(tx, id, "REASSIGNED", slot.id);
    await tx.auditEvent.create({
      data: {
        actorId: userId,
        action: "INTERVIEW_SESSION_REASSIGNED",
        targetId: id,
        detail: JSON.stringify({ oldStartsAt: session.startsAt.toISOString(), newStartsAt: slot.startsAt.toISOString(), oldAvailabilityId: session.availabilityId, newAvailabilityId: slot.id, oldInterviewerId: session.interviewerId, newInterviewerId: slot.interviewerId }),
      },
    });
  });
}

export async function cancelReassignmentRequired(userId: string, sessionId: string) {
  const id = z.string().trim().min(1).max(128).parse(sessionId);
  return db.$transaction(async (tx) => {
    await lockUsers(tx, [userId]);
    const operator = await requireActiveUser(tx, userId);
    if (!operator.roles.some(({ role }) => role === "ADMIN")) throw new AccessError();
    const session = await lockSession(tx, id);
    if (!session || session.status !== "REASSIGNMENT_REQUIRED") throw new AccessError();
    await tx.interviewSession.update({ where: { id }, data: { status: "CANCELLED", meetingUrl: null } });
    await enqueueInterviewNotification(tx, id, "CANCELLED", session.availabilityId ?? session.startsAt.toISOString());
    if (session.availabilityId) {
      await tx.interviewAvailability.updateMany({ where: { id: session.availabilityId, status: "BOOKED" }, data: { status: "CANCELLED" } });
    }
    await tx.auditEvent.create({ data: { actorId: userId, action: "INTERVIEW_SESSION_CANCELLED_BY_OPERATOR", targetId: id, detail: "Operator cancelled session requiring reassignment" } });
  });
}

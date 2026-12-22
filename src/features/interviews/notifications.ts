import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

const MAX_ATTEMPTS = 8;
const BATCH_SIZE = 25;
const LEASE_MS = 60_000;
const BASE_BACKOFF_MS = 30_000;
const MAX_BACKOFF_MS = 60 * 60_000;

export type InterviewNotificationEvent =
  | "BOOKED"
  | "CANCELLED"
  | "RESCHEDULED"
  | "REASSIGNED"
  | "REASSIGNMENT_REQUIRED"
  | "NO_SHOW_REVIEW"
  | "NO_SHOW_RECORDED"
  | "MEETING_LINK_UPDATED";

export async function enqueueInterviewNotification(
  tx: Prisma.TransactionClient,
  sessionId: string,
  eventType: InterviewNotificationEvent,
  occurrenceId: string,
) {
  const session = await tx.interviewSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      candidateId: true,
      interviewerId: true,
      startsAt: true,
      domain: { select: { name: true } },
    },
  });
  if (!session) throw new Error("Interview session disappeared before notification enqueue");

  const payload: Prisma.InputJsonObject = {
    eventType,
    domainName: session.domain.name,
    startsAt: session.startsAt.toISOString(),
  };
  const recipients = [...new Set([session.candidateId, session.interviewerId])];
  for (const recipientId of recipients) {
    const idempotencyKey = `${session.id}:${eventType}:${occurrenceId}:${recipientId}`;
    await tx.interviewNotification.upsert({
      where: { idempotencyKey },
      create: {
        sessionId,
        recipientId,
        eventType,
        idempotencyKey,
        payload,
      },
      update: {},
    });
  }
}

export type InterviewNotificationProvider = {
  /** The provider must honor idempotencyKey for retries to be safe. */
  send(input: {
    idempotencyKey: string;
    recipientEmail: string;
    eventType: InterviewNotificationEvent;
    payload: Prisma.JsonValue;
  }): Promise<{ providerMessageId?: string }>;
};

type ClaimedNotification = {
  id: string;
  idempotencyKey: string;
  eventType: string;
  attempts: number;
  claimToken: string;
  payload: Prisma.JsonValue;
  recipient: { email: string; active: boolean };
};

function safeFailureCode(error: unknown) {
  const name = error instanceof Error ? error.name : "DeliveryError";
  return /^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(name) ? name : "DeliveryError";
}

async function claimBatch() {
  return db.$transaction(async (tx) => {
    const [clock] = await tx.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
    await tx.interviewNotification.updateMany({
      where: {
        status: "PROCESSING",
        attempts: { gte: MAX_ATTEMPTS },
        leaseUntil: { lte: clock.now },
      },
      data: {
        status: "FAILED",
        claimToken: null,
        leaseUntil: null,
        failureCode: "DeliveryLeaseExpired",
      },
    });
    const claimable = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "InterviewNotification"
      WHERE "attempts" < ${MAX_ATTEMPTS}
        AND (
          ("status" IN ('PENDING', 'RETRY') AND "nextAttemptAt" <= ${clock.now})
          OR ("status" = 'PROCESSING' AND "leaseUntil" <= ${clock.now})
        )
      ORDER BY "nextAttemptAt" ASC, "createdAt" ASC, "id" ASC
      LIMIT ${BATCH_SIZE}
      FOR UPDATE SKIP LOCKED
    `;
    if (!claimable.length) return [] as ClaimedNotification[];

    const claimToken = randomUUID();
    const ids = claimable.map(({ id }) => id);
    await tx.interviewNotification.updateMany({
      where: { id: { in: ids } },
      data: {
        status: "PROCESSING",
        attempts: { increment: 1 },
        claimToken,
        leaseUntil: new Date(clock.now.getTime() + LEASE_MS),
      },
    });
    return tx.interviewNotification.findMany({
      where: { id: { in: ids }, claimToken },
      select: {
        id: true,
        idempotencyKey: true,
        eventType: true,
        attempts: true,
        claimToken: true,
        payload: true,
        recipient: { select: { email: true, active: true } },
      },
    }) as Promise<ClaimedNotification[]>;
  });
}

export async function dispatchInterviewNotifications(
  provider?: InterviewNotificationProvider,
) {
  if (process.env.INTERVIEW_NOTIFICATIONS_ENABLED !== "true" || !provider) {
    return { disabled: true, delivered: 0, retrying: 0, failed: 0 };
  }

  const claimed = await claimBatch();
  let delivered = 0;
  let retrying = 0;
  let failed = 0;
  for (const notification of claimed) {
    if (!notification.recipient.active) {
      await db.interviewNotification.updateMany({
        where: { id: notification.id, status: "PROCESSING", claimToken: notification.claimToken },
        data: { status: "FAILED", claimToken: null, leaseUntil: null, failureCode: "RecipientInactive" },
      });
      failed += 1;
      continue;
    }
    try {
      const result = await provider.send({
        idempotencyKey: notification.idempotencyKey,
        recipientEmail: notification.recipient.email,
        eventType: notification.eventType as InterviewNotificationEvent,
        payload: notification.payload,
      });
      const persisted = await db.interviewNotification.updateMany({
        where: { id: notification.id, status: "PROCESSING", claimToken: notification.claimToken },
        data: {
          status: "DELIVERED",
          deliveredAt: new Date(),
          providerMessageId: result.providerMessageId?.slice(0, 255),
          claimToken: null,
          leaseUntil: null,
          failureCode: null,
        },
      });
      if (persisted.count === 1) delivered += 1;
    } catch (error) {
      const isFinalAttempt = notification.attempts >= MAX_ATTEMPTS;
      const backoff = Math.min(
        MAX_BACKOFF_MS,
        BASE_BACKOFF_MS * 2 ** Math.max(0, notification.attempts - 1),
      );
      const persisted = await db.interviewNotification.updateMany({
        where: { id: notification.id, status: "PROCESSING", claimToken: notification.claimToken },
        data: {
          status: isFinalAttempt ? "FAILED" : "RETRY",
          nextAttemptAt: new Date(Date.now() + backoff),
          claimToken: null,
          leaseUntil: null,
          failureCode: safeFailureCode(error),
        },
      });
      if (persisted.count === 1) {
        if (isFinalAttempt) failed += 1;
        else retrying += 1;
      }
    }
  }
  return { disabled: false, delivered, retrying, failed };
}

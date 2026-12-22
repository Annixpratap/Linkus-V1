CREATE TABLE "InterviewNotification" (
  "id" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "recipientId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "nextAttemptAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "leaseUntil" TIMESTAMPTZ(3),
  "claimToken" TEXT,
  "deliveredAt" TIMESTAMPTZ(3),
  "providerMessageId" TEXT,
  "failureCode" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "InterviewNotification_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "interview_notification_status" CHECK ("status" IN ('PENDING', 'PROCESSING', 'RETRY', 'DELIVERED', 'FAILED')),
  CONSTRAINT "interview_notification_attempts" CHECK ("attempts" BETWEEN 0 AND 8),
  CONSTRAINT "interview_notification_delivery_state" CHECK (
    ("status" = 'DELIVERED' AND "deliveredAt" IS NOT NULL AND "claimToken" IS NULL AND "leaseUntil" IS NULL)
    OR ("status" <> 'DELIVERED' AND "deliveredAt" IS NULL)
  ),
  CONSTRAINT "interview_notification_lease_state" CHECK (
    ("status" = 'PROCESSING' AND "claimToken" IS NOT NULL AND "leaseUntil" IS NOT NULL)
    OR ("status" <> 'PROCESSING' AND "claimToken" IS NULL AND "leaseUntil" IS NULL)
  ),
  CONSTRAINT "InterviewNotification_sessionId_fkey" FOREIGN KEY ("sessionId")
    REFERENCES "InterviewSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "InterviewNotification_recipientId_fkey" FOREIGN KEY ("recipientId")
    REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "InterviewNotification_idempotencyKey_key"
  ON "InterviewNotification"("idempotencyKey");
CREATE INDEX "InterviewNotification_status_nextAttemptAt_createdAt_idx"
  ON "InterviewNotification"("status", "nextAttemptAt", "createdAt");

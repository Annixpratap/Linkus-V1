CREATE TABLE "PrivacyRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "details" VARCHAR(1000),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PrivacyRequest_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PrivacyRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PrivacyRequest_kind_check" CHECK ("kind" IN ('ACCESS', 'PERSONAL_DATA_CORRECTION', 'ERASURE', 'GRIEVANCE', 'ACCOUNT_CLOSURE')),
    CONSTRAINT "PrivacyRequest_status_check" CHECK ("status" = 'OPEN')
);

CREATE INDEX "PrivacyRequest_userId_createdAt_idx" ON "PrivacyRequest"("userId", "createdAt");
CREATE INDEX "PrivacyRequest_status_createdAt_idx" ON "PrivacyRequest"("status", "createdAt");
CREATE UNIQUE INDEX "PrivacyRequest_open_user_kind_key" ON "PrivacyRequest"("userId", "kind") WHERE "status" = 'OPEN';

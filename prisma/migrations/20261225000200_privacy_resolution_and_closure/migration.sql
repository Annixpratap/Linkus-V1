-- Operators can answer a privacy request. Existing rows stay OPEN.
ALTER TABLE "PrivacyRequest" DROP CONSTRAINT "PrivacyRequest_status_check";
ALTER TABLE "PrivacyRequest"
  ADD COLUMN "response" VARCHAR(1000),
  ADD COLUMN "resolvedAt" TIMESTAMP(3),
  ADD COLUMN "resolvedById" TEXT,
  ADD CONSTRAINT "PrivacyRequest_status_check" CHECK ("status" IN ('OPEN', 'FULFILLED', 'DECLINED')),
  ADD CONSTRAINT "PrivacyRequest_resolution_check" CHECK (
    ("status" = 'OPEN') = ("resolvedAt" IS NULL)
    AND ("status" = 'OPEN') = ("resolvedById" IS NULL)
  ),
  ADD CONSTRAINT "PrivacyRequest_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Private files to remove from disk. A row survives until the file is gone,
-- so a crash between the database commit and the file delete is retried.
CREATE TABLE "FileDeletion" (
  "storageKey" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FileDeletion_pkey" PRIMARY KEY ("storageKey")
);

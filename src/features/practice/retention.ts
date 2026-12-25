import { db } from "@/lib/db";

const BATCH = 200;

// Delete practice sessions past their stored expiry; turns cascade. The expiry
// is fixed when a session starts, so this never shortens a promised period.
// Row locks with SKIP LOCKED let concurrent sweeps and owner deletes overlap.
export async function sweepExpiredPractice(maxBatches = 50) {
  let removed = 0;
  for (let batch = 0; batch < maxBatches; batch++) {
    const count = await db.$executeRaw`
      DELETE FROM "PracticeSession" WHERE "id" IN (
        SELECT "id" FROM "PracticeSession"
        WHERE "expiresAt" <= (now() AT TIME ZONE 'UTC')
        ORDER BY "expiresAt" LIMIT ${BATCH}::int FOR UPDATE SKIP LOCKED
      )`;
    removed += count;
    if (count < BATCH) break;
  }
  return removed;
}

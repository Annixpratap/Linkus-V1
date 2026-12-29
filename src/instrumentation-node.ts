import { sweepFileDeletions } from "@/features/candidate-profile/storage";
import { sweepExpiredPractice } from "@/features/practice/retention";

const FIRST_RUN_MS = 60_000;
const INTERVAL_MS = 60 * 60_000;

// One timer per server process, outside the request path. A failed run is
// reported by exception class only and retried on the next interval.
export function scheduleRetentionSweeps() {
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const attempt = async (event: string, sweep: () => Promise<number>) => {
    try {
      const removed = await sweep();
      if (removed) console.info(JSON.stringify({ event, removed }));
    } catch (error) {
      console.error(JSON.stringify({
        event: event + "_failed",
        error: error instanceof Error ? error.name : "UnknownError",
      }));
    }
  };
  const run = async () => {
    await attempt("practice_retention_sweep", sweepExpiredPractice);
    await attempt("file_deletion_sweep", sweepFileDeletions);
    setTimeout(run, INTERVAL_MS).unref();
  };
  setTimeout(run, FIRST_RUN_MS).unref();
}

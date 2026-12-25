import { sweepExpiredPractice } from "@/features/practice/retention";

const FIRST_RUN_MS = 60_000;
const INTERVAL_MS = 60 * 60_000;

// One timer per server process, outside the request path. A failed run is
// reported by exception class only and retried on the next interval.
export function schedulePracticeSweep() {
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const run = async () => {
    try {
      const removed = await sweepExpiredPractice();
      if (removed)
        console.info(JSON.stringify({ event: "practice_retention_sweep", removed }));
    } catch (error) {
      console.error(JSON.stringify({
        event: "practice_retention_sweep_failed",
        error: error instanceof Error ? error.name : "UnknownError",
      }));
    }
    setTimeout(run, INTERVAL_MS).unref();
  };
  setTimeout(run, FIRST_RUN_MS).unref();
}

# ADR 0078 · Remove expired practice on a schedule

Accepted for local synthetic use on 2026-12-25 (Asia/Calcutta). Completes the worker sweep left open by [ADR 0074](0074-saved-private-practice.md).

## Decision

- `sweepExpiredPractice()` deletes practice sessions whose stored `expiresAt` has passed, including unfinished ones. Turns cascade. It works in batches of 200 with `FOR UPDATE SKIP LOCKED`, so concurrent sweeps and owner deletions do not block each other. One run stops after 50 batches.
- The Next server starts the sweep through `src/instrumentation.ts`, first one minute after startup and then hourly. The timer never delays startup or requests, and does not run during a build.
- A run that removes rows logs only the count. A failure logs only the exception class and is retried an hour later.
- Deletion on read stays, so a candidate never sees an expired session between sweeps.
- `npm.cmd run privacy:preview` reports sessions awaiting removal as `practiceDue`.

## Alternatives

- Extend the Python media worker: it has no database access, and is optional.
- An operator command: relies on someone remembering to run it.
- A separate Node worker or queue: no measured need for another process.
- Sweep every retention category now: the others need holds, closure and trigger-safe deletion under the [retention design](../retention-deletion-design.md). Practice has a fixed expiry, no immutability trigger and no other dependent record.

## Consequences

Rows are removed within about an hour of expiry while a server is running. With no server, they wait until one minute after the next start. A host that suspends idle processes would need an external schedule. The 90-day period is still a provisional default awaiting owner and privacy approval. Backups are not covered.

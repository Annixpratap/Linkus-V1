# ADR 0062 · Keep recording cutoffs independent between rooms

Accepted for local synthetic development on 2026-12-14 (Asia/Calcutta). Extends [ADR 0061](0061-worker-storage-isolation.md).

In the two-room rehearsal the first room's lock prevented the second room's timer from firing within 1.45 seconds. A synchronous 700 ms recorder stop moved the second cutoff from the one-second sweep to 1.70 seconds. The pinned recorder cancels its own asynchronous tasks and flushes codecs synchronously. Moving only its stop call to another thread would manipulate tasks owned by the original event loop.

Keep relay subscriptions on the call loop. Run both encoders for a room together on a dedicated event loop from a bounded thread pool. Pull at most one frame at a time per subscription. Reject frames crossing the session deadline or peer lease. Limit admission before allocating a new room. Allow one timer check per room at a time and keep unrelated rooms moving. On shutdown detach all rooms before awaiting slow finalization. A timed-out flush must leave the segment private.

This keeps the existing single-segment consent and review rules. The worker is still a single local process with finite CPU and storage. Thread isolation cannot establish a real-time guarantee or terminate a hung native codec. Verify with synthetic stalls and real loopback playback before relying on the local behavior.

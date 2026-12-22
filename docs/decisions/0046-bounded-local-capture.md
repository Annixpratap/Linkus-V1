# ADR 0046 — Local capture and transcription limits

Accepted for synthetic use on 2026-12-13 (Asia/Calcutta)

The recorder previously decoded an entire feed before running Whisper. Process mono 16 kHz audio in one-minute windows with feed-relative offsets. This bounds audio buffers. Speech crossing a boundary may lose context. Preserve the original per-feed timing disclaimer and review controls.

Next sends the scheduled cutoff from the assigned session to the loopback worker. Use the earliest monotonic cutoff, at most one hour. The one-second sweep closes the session at the cutoff and stops capture at 1 GiB combined video or less than 512 MiB free disk. These are local thresholds, not exact byte guarantees. In-flight frames and encoder flushes can overshoot. A storage stop leaves the call available. Neither withdrawal nor disconnection authorizes automatic resumption.

Disconnect recorder subscriptions before writing stop metadata. Reject expired work before publishing transcripts. Base expiry on the capture start marker and remove that marker last so later revisions do not extend retention. File cleanup requires the worker to be running. This is a single-process local design. A hosted deployment still needs durable private storage, capacity management and independently verified deletion.

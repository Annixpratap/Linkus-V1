# ADR 0061 · Keep recording timers independent of storage scans

Accepted on 2026-12-14 (Asia/Calcutta) for local synthetic development. Extends [ADR 0046](0046-bounded-local-capture.md) and [ADR 0060](0060-media-retention-preview.md).

The previous loop enforced lease and deadline cutoffs and then walked the entire recording store. An unreadable directory could terminate that loop. A slow scan could also delay a cutoff even with exception handling.

Keep room timers in their own task. Run storage discovery and expired file removal off the event loop. Retry scans after transient directory failures, skip individual unreadable bundles and recheck age and file types before removal. Resume pending transcript jobs when storage recovers. Schedule each bundle once per worker lifetime, retaining the existing internal retries and restart recovery. Published transcripts keep their original line positions.

Reuse the preview's file checks. Reject linked directories, special files and Windows reparse points. If the current metadata cannot be checked, withhold media. Cleanup only removes the existing list of worker artifacts. Unknown regular files remain. Keep the start marker until all other files are gone.

On Unix, removing part of an expired legacy bundle can move its directory change timestamp. Before removing anything from such a bundle, preserve the already-expired fallback time in the existing start marker format. Create the dated empty marker outside the bundle and link it into place without replacing an existing file. A filesystem without hard-link support can leave this legacy cleanup pending. The read-only preview never creates a marker.

This remains a trusted-host design. Metadata checks cannot prevent an adversarial path swap during an operation. Active room file operations and encoder finalization can still introduce latency. The local fixture verifies timer progress during a stalled background scan, not a hard real-time guarantee or production storage isolation.

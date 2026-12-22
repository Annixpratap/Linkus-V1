# ADR 0060 · Report local recording retention separately

Accepted on 2026-12-14 (Asia/Calcutta) for synthetic development.

The résumé preview follows one database. A single worker serves both the demo and the synthetic browser runs. Counting recording folders under a single database would imply ownership the report cannot establish. Use a separate host-wide command with the Python standard library. This keeps the check usable when the worker is offline and avoids importing the server, opening a database or reading the worker token.

Share the 24-hour age calculation with the worker. Prefer the capture start marker. Older folders may lack it, in which case the worker uses directory metadata. Changes to the directory can move that fallback clock on Unix. Report this uncertainty explicitly.

Scan only the expected directory depth. Ignore linked and unexpected directory entries, count omissions and never log a path. Classify open and recently stopped folders separately because a metadata snapshot cannot distinguish an active call from a crash or a pending encoder flush. Treat a closed segment as finalized only with two nonempty regular feeds. Transcription failure is independent of video finalization.

This is a read-only observation on a trusted local host. Concurrent capture or cleanup can change counts. No playback, transcript parsing, contact lookup, erasure, retention extension or change to consent is authorized. The [inventory](../retention-inventory.md#recording-preview) explains the counters.

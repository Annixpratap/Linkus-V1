# ADR 0050 · Separate local résumé storage and preview retention counts

Accepted on 2026-12-13 (Asia/Calcutta) for synthetic development.

The demo, service tests and browser tests had separate databases but shared a résumé folder. A scan against just one database could misclassify valid files. Preserve the demo path and assign dedicated sibling folders to linkus_test and linkus_e2e. Both test databases had zero references on this workstation before the change. Other workstations may have legacy fixtures. Never automatically relocate, fall back to or delete those files.

Use an operator CLI for a read-only snapshot and directory walk. A dashboard request would introduce storage latency and another access path. The database reads only aggregate age thresholds and paged opaque storage keys. The filesystem scan reads directory entries and ignores links. Storage changes during a scan can affect counts. Space usage grows with the number of references. Limit this implementation to local development.

Skip categories lacking reliable dates. No status update, closure verification, legal hold decision, backup, erasure or follow-up job is performed. The [inventory](../retention-inventory.md) explains how to interpret the report.

# ADR 0042 — Local completion scope and clock consistency

Accepted for synthetic use on 2026-12-12 (Asia/Calcutta)

The owner requested completion against the original brief. Work through local workflows in phase order. Live sign-in, real people, external messages, hosted operations and publishing remain separate decisions. Preserve the approved candidate/version limit and six-month quiz sharing rule.

On this host the Prisma adapter returned 15:17Z for a database clock reading of 09:47Z. Set application PostgreSQL sessions to UTC so raw clocks, timestamp defaults, deadlines and triggers agree regardless of host time zone. A per-query offset would miss triggers and fail across time zones. Preserve historical rows because some were written from application instants and others from database wall times. Reconcile legacy synthetic times before using historical metrics.

Count scheduled and in-progress bookings plus completions from all assigned sessions, independent of list pagination. Exclude cancellations and unresolved attendance from both counts.

Keep original Whisper output alongside an atomic, single-worker review file. A candidate can suggest one change per line and the assigned approved interviewer can accept or decline once. The 100-suggestion cap and 600-character limit bound local processing. This keeps private wording under the same file expiry as the media. Neither account can change scores through transcript review. A distributed worker would need transactional versioning. Record capture boundaries and explicitly label interrupted capture. A closed segment does not prove a complete interview.

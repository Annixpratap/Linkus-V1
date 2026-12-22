# ADR 0020: Use one-time, timezone-aware interview slots

Date: 2026-11-26 (Asia/Calcutta)
Status: accepted for local synthetic-data implementation under the provisional defaults in ADR 0018; real-candidate use remains gated.

## Context

P2-02 needs approved interviewers to publish availability and candidates to book it without overlapping sessions. Availability is user-entered local time; daylight-saving transitions can make a local time nonexistent or ambiguous. Concurrent booking requests must not reserve the same slot or give either participant overlapping sessions.

## Decision

- Publish individual, one-time 60-minute slots by approved domain. Recurring availability is outside this slice.
- Accept a local `YYYY-MM-DDTHH:mm` value and an IANA timezone. Resolve it to exactly one instant. Reject invalid zones, nonexistent local times during a DST jump, and ambiguous local times during a DST fall-back; require the interviewer to select an unambiguous time.
- Store slot/session instants as PostgreSQL `TIMESTAMPTZ` and retain the IANA zone on availability for consistent display. Candidate booking selects the slot; it does not supply or alter the deadline/time.
- Lock all involved `User` rows in sorted ID order inside the transaction before checking availability or session overlaps. Lock the approved domain application row before reserving a slot so approval revocation and booking serialize. Publishing availability uses the same interviewer lock.
- Reserve with a conditional `OPEN` to `BOOKED` update and create the session in the same database transaction. A unique session-to-availability relation prevents booking one slot twice. If any step fails, the transaction rolls back.
- Treat intervals as half-open `[start, end)`: back-to-back appointments are allowed; any true overlap for either participant is rejected. All availability and booking writes must go through the feature service and follow the row-locking protocol.
- Only show future `OPEN` slots to candidates when both accounts are active and the interviewer still has approval for that domain. An interviewer can cancel only their own open slots. Existing bookings cannot be canceled through the availability action.

## Alternatives

- Recurring weekly rules: deferred. They add recurrence exceptions, DST transitions, and editing semantics before the pilot needs them.
- Accept an arbitrary UTC instant without the source timezone: rejected because the interviewer cannot reliably review what local time was published.
- Add `btree_gist` exclusion constraints immediately: deferred to avoid requiring a database extension. Transactional row locks serialize all application writers; overlap checks run under those locks. Direct privileged SQL that bypasses the feature service is outside this application guarantee and must remain unavailable to runtime users.
- Create the availability and session in separate transactions: rejected because a slot could be marked booked without a session or be booked twice.

## Consequences

Availability and booking use a single slot rather than recurring schedules. DST wall times fail clearly instead of silently shifting. Overlap safety depends on every write path using the service transaction and lock order. No reminder, meeting-link delivery, session cancellation/rescheduling, no-show adjudication, rubric scoring, or employer visibility is added here. Behavioral evidence for concurrent booking remains required before claiming P2-02 complete.

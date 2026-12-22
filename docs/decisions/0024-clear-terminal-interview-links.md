# ADR 0024: Clear meeting links when an interview can no longer be delivered

Date: 2026-11-26 (Asia/Calcutta)
Status: accepted for local synthetic-data implementation.

## Context

The P2-04 review confirmed that meeting URLs were hidden from terminal sessions but remained stored after completion, cancellation, no-show review or interviewer approval revocation. A meeting URL is a temporary delivery credential; retaining it after the session can no longer use it has no current product purpose. The review also found that a repeated reject/reapprove/reject cycle needs a distinct outbox occurrence for each revocation.

## Decision

- Clear `meetingUrl` in the same transaction when a session is cancelled, completed, enters no-show review, is cancelled after reassignment, or becomes `REASSIGNMENT_REQUIRED`. Reschedule and reassign already clear it.
- Use the unique interviewer-decision audit event ID as the outbox occurrence key when approval revocation sends a session to reassignment review. A later revocation cycle therefore creates distinct notification intent.
- Keep only the hostname in the meeting-link audit event. Do not preserve URL history in an audit record.

## Consequences

Meeting URLs remain available only while a session is scheduled or in progress and are removed at every terminal/non-delivery transition. No additional migration is required. The old link cannot be reconstructed from audit history. This is an intentional local policy default; retention and meeting-provider rules still require owner approval before a real-candidate pilot.

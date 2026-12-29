# Privacy operator and account-closure implementation plan

> Updated 2026-12-25: [ADR 0082](decisions/0082-hosting-readiness.md) implements answers and account closure, with fewer request states than planned here. Retention holds and scheduled deletion remain open. The text below is the original design.

Updated: 2026-11-28 (Asia/Calcutta). Design only. No account was deactivated or deleted.

## Current boundary

The local-only `PrivacyRequest` intake records one `OPEN` request per account and type, with a private admin queue and a minimal audit event. The production route is disabled. The schema currently constrains status to `OPEN`; any operator transition needs a new additive migration and service, not an edit to the applied intake migration. A request is not verified identity, account closure, erasure, or a promise of response.

## Operator workflow

1. **Set ownership before real use.** Record a verified public business privacy contact, responsible operator and backup operator, supported jurisdiction, response channel, escalation path, and calendar coverage. Keep personal addresses out of source and avoid pretending an unattended admin queue is monitored.
2. **Triage with least privilege.** Future states should be `OPEN → IN_REVIEW → WAITING_FOR_REQUESTER → APPROVED/DECLINED → FULFILLED`, with a separate immutable event table recording actor, time, transition code and a bounded internal note. Do not overwrite the original request or store sensitive evidence in the audit detail. The requester should see a truthful status and a private response path, including after account access is revoked.
3. **Verify identity for destructive requests.** Require a fresh authenticated GitHub session bound to the already provisioned numeric provider ID and an out-of-band review when risk is elevated. Never infer ownership from an email address or accept a pasted user ID. The local credentials demo cannot satisfy real closure identity verification.
4. **Resolve scope and holds.** Distinguish access, factual personal-data correction, grievance, erasure and verified account closure. Assessment score/content correction and extra time remain unavailable under ADR 0029. Record any lawful hold, its basis and expiry in a separately restricted record; an operator cannot use a free-form note as an indefinite hold.
5. **Communicate outcome.** A request is fulfilled only after the applicable data operations and recovery checks succeed. Send the user a confirmation through an approved delivery channel; store only a minimal delivery reference. Do not mark a closure complete when access was merely disabled.

## Closure transaction and workers

The first closure mutation should lock the `User` row and the request, verify the operator and request state, and atomically:

- set `User.active = false` so `actor()` denies the next request;
- deactivate active `OrganizationMembership` records and block future interview availability/booking;
- revoke `ResultShare` rows through the candidate's `Attempt → Result` path and `InterviewEvaluationShare` rows by `candidateId`;
- clear meeting links and cancel or reassign open sessions using explicit lifecycle transitions, rather than leaving another participant with a silent booking;
- cancel unsent notification work that could disclose meeting details; preserve only minimal terminal delivery metadata;
- create durable, idempotent deletion intents for résumé storage and later data-category workers;
- write a purpose-limited closure event with the request ID, operator ID and state code, without résumé names, answers, transcript text, scores or private notes.

This transaction does not physically delete account-linked evidence. The approved retention schedule in ADR 0029 controls later removal. A retry must detect the already closed state and return the existing outcome, not duplicate revocations or events. Concurrent closure, booking, profile upload and share operations must serialize on the relevant account/session rows; a successful closure must win on the next request.

## Data dependency and deletion order

| Source | Closure handling | Later deletion constraint |
| --- | --- | --- |
| `UserRole`, `OrganizationMembership`, `CandidateProfile`, `CandidateProject` | Revoke access; clear profile and schedule private file removal when approved. | Restrictive user FKs; project cascade only. Resume metadata and file deletion are not atomic today. |
| `Attempt`, `AttemptAnswer`, `Result`, `ResultShare` | Revoke all live employer grants; retain candidate history only while account remains accessible. | Delete child-to-parent at twelve-month due date; published assessment definitions remain immutable. |
| `InterviewerApplication`, `InterviewAvailability` | Stop new approvals/slots and cancel open availability. | Private references and review reasons need 90-day application policy and minimal audit. |
| `InterviewSession`, `InterviewNotification`, `InterviewConflict`, `InterviewEvaluation`, ratings and shares | Resolve active sessions and outbound work; revoke candidate shares. | Published evaluations and conflict decisions have immutable triggers; a new reviewed retention path is required before deletion. |
| `AuditEvent`, rubric/calibration creator or reviewer FKs, `PrivacyRequest` | Preserve minimal operational history under restricted access. | Required actor/user FKs prevent account hard delete; plan nullable or pseudonymous references and purpose-limited tombstones in additive migrations. |
| Backups and private files | Record deletion intents and file retry status separately from the main transaction. | A restore must replay post-backup deletions before service is exposed; provider and 35-day rolling backup controls remain unselected. |

## Required migrations and proof before execution

1. Add request transition and event records, assignment/lease fields and restricted operator policy. Preserve immutable transition history; constrain legal-hold state.
2. Add closure work/deletion-intent records with unique idempotency keys. Define FK and trigger changes in new migrations only. Prove account de-identification does not leave a join path back to the person.
3. Implement a dry-run that reports category counts and opaque IDs. Review its output on a synthetic database snapshot before any deletion job.
4. Verify simultaneous booking/share/upload versus closure, stale sessions, employer next-request revocation, failed file removal retries, notification cancellation, hold expiry, and restored-backup replay. Keep expected failures visible to operators without exposing private content in logs.
5. Complete live OAuth acceptance, approved delivery and private file storage; name and verify the operator/contact; review applicable law and accessibility; then seek separate owner approval for a real-candidate pilot.

No automatic account deletion or production data processing is authorized by this document.

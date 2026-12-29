# Retention and deletion implementation design

> Updated 2026-12-25: account closure and the file deletion queue are implemented under [ADR 0082](decisions/0082-hosting-readiness.md). Deletion by age and backup replay remain open.

**Status** · See the [read-only inventory](retention-inventory.md) for the 2026-12-13 database and local asset review. Local request intake exists under [ADR 0031](decisions/0031-privacy-request-intake.md). Automatic interview media expiry is a separate demo feature. Verified closure and general retention enforcement remain open under [ADR 0029](decisions/0029-recommended-pilot-data-policies.md).

## Data map and constraints

| Data | Current storage | Retention rule | Main constraint |
| --- | --- | --- | --- |
| Account, role and candidate profile | `User`, `UserRole`, `CandidateProfile`, `CandidateProject` | Profile while active; close/delete within 30 days after verified account closure | Most required user relations use restrictive foreign keys. `CandidateProject` and `PracticeBudget` use cascades. `AuditEvent.actorId` requires a user row. |
| Candidate résumé | Opaque file under ignored `.local/private-resumes/`; key and metadata in `CandidateProfile` | Remove immediately on candidate request; remove by account closure + 30 days | File system and database cannot commit atomically. Upload renames a temporary file before saving its metadata. Replacement and removal unlink the old file after commit. Failure may leave an orphan. This storage is local-only. |
| Assessment attempts, answers, results and shares | `Attempt`, `AttemptAnswer`, `Result`, `ResultShare` | Employer access ends at 6 months; candidate history and linked assessment data retained for 12 months after finalization | Required FKs are restrictive. Result definitions and versions must stay immutable. Existing answers/results are linked to candidate identity through `Attempt.userId`. |
| Interview sessions, evaluations, ratings, shares and conflicts | `InterviewSession`, `InterviewEvaluation`, `InterviewEvaluationRating`, `InterviewEvaluationShare`, `InterviewConflict` | Retain 12 months after the session and evaluation are final | Published evaluation, ratings, conflict dispositions and related rubric rows have immutability triggers. Interview evidence is employment-sensitive and employer DTOs intentionally omit private notes/conflicts. |
| Interviewer applications and evidence | `InterviewerApplication` | Retain 90 days after final decision | Required user/domain FKs are restrictive. References and review reasons may include personal data. |
| Notification outbox | `InterviewNotification`, including JSON payload, recipient and provider fields | Delete 30 days after delivered or terminally failed/cancelled | Required session/recipient FKs are restrictive; payload may hold meeting details. Retried pending notifications cannot be purged as terminal. |
| Security and access audit | `AuditEvent` | Retain 1 year after event | Required `actorId` FK prevents account deletion; free-form `detail` can contain data that should not be retained or exposed. |
| Backups | No production backup configured | Rolling maximum 35 days | No provider or restore process selected. A restored backup could reintroduce already-erased rows unless deletion evidence is replayed before access. |

## Recommended deletion behavior

1. **Close access immediately.** Mark the account inactive, block login, remove active memberships/roles as policy allows, revoke result and interview shares, and prevent new bookings or resume downloads in one transaction. Keep the deletion request identifier separate from résumé contents and answers.
2. **Remove profile and private files.** Clear candidate profile fields and file metadata, delete project rows, then remove the opaque file through a durable, retryable deletion queue. A periodic reconciliation job must detect unreferenced files and missing-file metadata; it must report counts/opaque keys only, never filenames or file contents.
3. **Honor due dates and legal holds.** A scheduled worker selects due rows in bounded batches, acquires a lease/row lock, checks a documented retention hold, and processes the deletion idempotently. A dry-run mode reports counts and anonymized identifiers. No bulk cleanup runs without review of the dry-run output.
4. **Erase candidate-linked assessment data.** At 12 months, remove share grants, results and answers, then attempts, using transactions and a reviewed child-to-parent order. Preserve immutable assessment versions, questions and scoring definitions. Record a minimal deletion audit event without scores, answers or free-form reasons.
5. **Erase interview data deliberately.** At the session retention deadline, remove shares and notification payloads, then ratings/evaluations/conflicts and sessions only after a new migration and trigger review. Existing immutability triggers deliberately reject deletes/updates for some published evidence. Do not bypass or disable them ad hoc; add an explicit, audited retention path that preserves assessment immutability and cannot be invoked by normal application users.
6. **Resolve identity and audit retention.** Do not claim full erasure by merely setting `User.active = false` or replacing the email/name; stable IDs and linked assessment/interview history still identify a person. Design an explicit way to remove the account while retaining only minimum audit evidence, such as nullable/pseudonymous audit actors and purpose-limited tombstones. Define how outstanding FKs are handled and prove the result cannot be re-associated through retained tables.
7. **Expire backups and restore safely.** Use encrypted, access-controlled rolling backups capped at 35 days. Keep a deletion ledger separate from the backed-up database, or retain deletion tombstones longer than the backup window. Before any restore is exposed, replay all deletions whose requests post-date the backup, verify private files separately, then run integrity checks. Do not use production data for restore rehearsals.

## Required implementation sequence

1. Inventory every `User` relation, database FK, trigger, private file reference, notification payload, and employer DTO. The inventory above is a starting map, not a complete FK-by-FK migration plan.
2. Add an authenticated privacy/data-rights request path and a named operator; do not conflate it with disabled assessment-score corrections or extra-time requests. The local-only request path and private admin queue exist under ADR 0031; named operator, verified contact and response workflow remain open. Production intake is disabled.
3. Design additive schema changes for request/hold state, idempotent work leases, audit actor de-identification and storage deletion intents. Never edit an applied migration.
4. Implement account closure/access revocation and file deletion as a bounded feature with transactional database state and retryable filesystem work.
5. Implement separate retention jobs per data category, with dry-run, hold checks, bounded batches, audit minimization, retries and observable failure status.
6. Review immutability trigger changes and FK deletion order against a synthetic database snapshot. Validate retry/concurrency and crash recovery; do not use destructive resets against `linkus`.
7. Add provider-specific backup lifecycle and restore rehearsal only after a hosting provider, operators, retention controls and recovery approval are selected.

## Gates before real-candidate use

- Verified privacy contact and responsible operator are published.
- Account closure and data-rights behavior is tested against all relational and file storage paths.
- Deletion and retention jobs have measured dry-run evidence, idempotent retries, trigger-safe behavior and backup/restore integration.
- Legal holds, applicable jurisdiction and any statutory recordkeeping exceptions are reviewed by qualified counsel.
- No raw answers, keys, résumé contents, conflict explanations, accommodation details, or private notes appear in deletion logs or employer views.

This architecture review is not authorization to deploy, process real-candidate data, create backups, or delete any current records.

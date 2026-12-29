# Retention inventory for synthetic Linkus

Reviewed on 2026-12-25 (Asia/Calcutta). The [policy](decisions/0029-recommended-pilot-data-policies.md) and [operator boundary](decisions/0032-verified-closure-and-operator-boundary.md) still govern access. The inventory does not authorize erasure.

## Reproduce the database map

Run `npm.cmd test` to migrate the isolated database. Run `npm.cmd run privacy:inventory -- --details` to inspect each public application column, foreign key definition, delete action and non-internal trigger. The tool reads PostgreSQL metadata from local `linkus_test` in a read-only transaction. It does not open files or query private row values. Run `npm.cmd run privacy:inventory -- --check` to compare with this review. A changed fingerprint requires reviewing the differences, including database-version formatting changes.

The baseline covers 39 application tables, 273 columns, 64 foreign keys, 26 direct user references and 14 application triggers. Since the 2026-12-13 review it adds saved practice, candidate listing fields, [application recusals](decisions/0079-application-review-recusal.md) and [privacy answers with a file deletion queue](decisions/0082-hosting-readiness.md). Prisma migration history is excluded. The column, foreign key and trigger fingerprint is `3192e0c79935ae631fb684af0ad2ca0a959ab3ddba870c2110987c432ac73332`. It does not cover application code, external storage or check constraints.

## Preview counts

Run `npm.cmd run privacy:preview` on the synthetic demo. The [local preview](decisions/0050-local-retention-preview.md) accepts a plain loopback PostgreSQL URL for `linkus`, `linkus_test` or `linkus_e2e` outside production. Those databases use `.local/private-resumes`, `.local/private-resumes-test` and `.local/private-resumes-e2e` respectively. Use the project root. Review any legacy test references separately.

The UTC snapshot counts results past employer expiry, results twelve calendar months after finalization, audit events one year old delivered notification rows thirty days after delivery, and practice sessions past their stored expiry. The [practice sweep](decisions/0078-practice-retention-sweep.md) removes that last group hourly, so a count that persists while the server runs needs investigation. These counts can overlap. No inference is made from updated timestamps for cancellation, failure, account closure, application or interview finality. Holds and backup retention remain outside the preview.

The résumé report counts matched references, missing files, invalid references, unlinked PDFs, temporary writes and unexpected entries. A missing directory makes all valid references missing. No file bodies, names or storage keys are printed. Repeat after uploads stop before investigating a discrepancy. An unlinked entry can be an in-progress upload or a legacy test fixture. Never use these counts as deletion instructions.

## Recording preview

Run `npm.cmd run privacy:media` from the project root with Python 3.12. The [local recording preview](decisions/0060-media-retention-preview.md) works with the worker stopped. It covers the shared synthetic recording store for the whole host. It never opens file bodies. The command does not create a missing store.

Each inspected folder contributes to one state.

| State | Meaning |
| --- | --- |
| `finalized` | A closure marker and both nonempty MP4 files are present. Playback and transcript quality are unverified. |
| `incomplete` | A closed folder lacks a nonempty feed, or a folder without closure failed or expired. |
| `stoppedUnfinalized` | Capture stopped and the worker may still be saving the segment. |
| `openOrInterrupted` | There is no confirmed stop. The call may still be active. |

The remaining counts overlap these states. `expiredFolders` and `expiredFiles` count folders at least 24 hours old and the regular files still inside, including markers and unexpected files. New corrections do not extend the start marker. `missingStart` counts folders relying on the less reliable directory clock. `unexpectedFiles` counts unfamiliar regular files. `skippedEntries` counts excluded top-level entries, including folders that could not be safely inspected. A missing store produces zero counts. An unsafe or inaccessible root fails the command.

Repeat the preview after recording and processing settle. Check worker availability if expired counts persist. Investigate unexpected or skipped entries before relying on totals. A clean snapshot cannot establish deletion from backups or copies. Never remove a folder based on these counts.

The [worker's independent storage scan](decisions/0061-worker-storage-isolation.md) retries unavailable folders. A linked directory or special file blocks automatic processing of that bundle. For expired legacy folders without a start marker the worker pins the already-expired timestamp before cleanup. If the filesystem cannot create hard links, legacy cleanup may remain pending. The preview can still count that folder.

Run `python -B scripts/check-media-retention.py` for the temporary metadata fixtures. The Linux run exercises real symbolic links. With media dependencies installed, `python -B scripts/check-media-recovery.py` also checks that an aged synthetic capture is denied and disappears from the preview after worker cleanup.

## Direct user references

| Relationship | Referencing fields | Dependencies to review |
| --- | --- | --- |
| Identity and organization | UserRole.userId, OrganizationMembership.userId | Clerk and GitHub IDs are on User itself. Disabling a role cannot invalidate copies already downloaded. |
| Profile and practice | CandidateProfile.userId, PracticeBudget.userId, PracticeSession.userId | CandidateProject cascades from CandidateProfile. PracticeBudget and PracticeSession cascade from User, and PracticeTurn cascades from PracticeSession. Saved turns hold the candidate's answers. Other direct links require deliberate handling. |
| Quiz | Attempt.userId | ResultShare depends on Result. AttemptAnswer and Result depend on Attempt. Keep versions and questions. |
| Application and schedule | InterviewerApplication.userId, ApplicationRecusal.reviewerId, InterviewAvailability.interviewerId, InterviewSession.candidateId, InterviewSession.interviewerId | Keep the other participant's commitments and notification state consistent. A recusal holds an administrator's private reason and restricts deletion of the application. |
| Rubrics and calibration | InterviewRubric.createdById, InterviewCalibrationCase.createdById, InterviewCalibrationReview.reviewerId | Submitted reviews and ratings and published rubric definitions are protected. |
| Reviewer decisions | InterviewConflict.declarerId, InterviewConflict.reviewedById, InterviewEvaluation.evaluatorId, InterviewEvaluation.correctedById | Resolve conflicts, protect submitted evaluations and ratings, and follow self-referencing correction chains. |
| Publication | InterviewEvaluationShare.candidateId, InterviewEvaluationShare.grantedById | Grants belong to specific revisions. Both evidence types store shortlist time, review start and contact status on their grant. |
| Recording and delivery | InterviewRecordingConsent.participantId, InterviewRecordingConsent.interviewerId, InterviewNotification.recipientId | Recording jobs reference the session. Pending work, consent and the two-party file bundle have separate lifecycles. |
| Privacy and audit | PrivacyRequest.userId, PrivacyRequest.resolvedById, AuditEvent.actorId | Free text, actor IDs, embedded targets and event detail can identify people even after profile removal. |

## Non-relational data

- The [profile service](../src/features/candidate-profile/service.ts) writes an opaque PDF and temporary PDF under ignored `.local/private-resumes`. CandidateProfile stores the key, original filename, upload time and byte count. A file move precedes the metadata transaction. Removing or replacing the old file follows commit. A crash can leave unlinked files. Never print keys or filenames in reports.
- The [media worker](../scripts/interview-media.py) stores candidate and interviewer MP4 files, transcript, draft, correction history, temporary review file, timing markers, limit reason and failure or closure flags in a hashed session directory. The directory includes both participants' data. Local expiry is 24 hours. The worker token and synthetic speech fixture are operational assets, separate from participant files.
- [Notifications](../src/features/interviews/notifications.ts) store event type, domain name and UTC start in the payload. The idempotency key encodes session, occurrence and recipient. Email is resolved at dispatch. Delivery provider IDs and failure codes can link back to a person. No outbound adapter is enabled.
- Mock interview answers and feedback are saved for 90 days in PracticeSession and PracticeTurn ([ADR 0074](decisions/0074-saved-private-practice.md)). Project rehearsal drafts stay in the current tab. MiniLM reads stdin and returns only similarity values. An optional local chat service has its own retention boundary. The daily budget stores user ID, date and count. Do not include answers in telemetry or diagnostics.
- [Quiz reports](../src/features/results/service.ts) project agreed name, title, domain, level, type, version, date, sharing validity, points, maximum, percentage and breakdown. [Interview reports](../src/features/interviews/review.ts) expose agreed name, domain, session time, revision, rubric version, scores and criterion anchors. List controls also use organization name, evidence and grant references and grant-scoped recruiting state. No raw answers, profiles, transcripts, private observations or verification records belong in either response.
- Same-cluster database snapshots do not include local résumé or interview directories. Hosted backup media, retention holds, external identity lifecycle and replay procedures remain unresolved. Before implementing deletion, review trigger-safe sequencing, per-category holds and timing anchors using [the retention design](retention-deletion-design.md).

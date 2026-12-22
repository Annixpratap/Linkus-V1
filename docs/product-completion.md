# Local product audit · 2026-12-12

Against [the original prompt](../interview-platform-codex-prompt.md), [owner decisions](decisions/0028-pilot-policy-owner-responses.md) and [ADR 0042](decisions/0042-local-product-completion.md). Synthetic accounts only.

| Scope | Current implementation | Remaining acceptance |
| --- | --- | --- |
| Phase 1 | Catalog, syllabus, profile and private PDF, versioned timed assessments, personal review and revocable evidence, applications, administration, invitation binding and privacy intake | Live Clerk verification deferred. Operator and privacy contact pending. Reviewed retention execution, accessibility, question validation and real release approval remain open. |
| Phase 2 | Availability, booking, calendar reminders, conflicts, lifecycle, outbox, calibration, [rubric evidence and revision review](decisions/0063-evaluation-evidence-review.md), [participant replay after disconnection](decisions/0057-interrupted-capture.md), interviewer totals and local transcript suggestions | Single capture segment. Hosted delivery, durable private storage, real capture accuracy and consent review remain open. |
| Phase 3 | [Fourteen mock scenarios and 42 study tips](decisions/0056-applied-question-sets.md), [bounded feedback](decisions/0043-private-practice.md), [offline semantic matching](decisions/0047-local-semantic-practice.md), [clarification prompts](decisions/0059-practice-clarification.md), optional loopback chat and [project rehearsal](decisions/0055-private-project-rehearsal.md) | Independent model quality and practice review |
| Phase 4 | [Grant-scoped shortlists, version filters and in-app contact](decisions/0044-grant-scoped-recruiting.md), timed reviews started by opening a leaderboard profile ([ADR 0075](decisions/0075-friction-reduction-pass.md)), admin measures, contention and recovery rehearsal | External backups, realistic production load, validated recruiter time and external delivery remain open |

Keep [handover](../HN.md/context.md) as the verification log. Release checks in the [roadmap](../AGENT_ROADMAP.md) still apply.

## Local rehearsal

In the isolated browser suite, interrupt a completed save and submission after the service returns. Verify one follow-up read, the persisted selection and the original result. Also interrupt both requests to check the [unconfirmed state](decisions/0072-attempt-reconciliation.md). Inspect the [time and save bar](decisions/0071-quiz-status.md) on question six with keyboard focus.

For a new quiz, [review the time limit](decisions/0069-timed-quiz-review.md), cancel and reopen it. Start once. Skip a question and use [submission review](decisions/0070-incomplete-quiz-submission.md) to navigate back without choosing an answer. Leaving the review open must not pause expiry.

For quiz sharing, open the same result twice. Withdraw in one tab and share again. Submit the original withdrawal in the second tab and verify the replacement report still opens only with the new permission. Check that an expired result still allows withdrawal and denies employer reads. See [ADR 0065](decisions/0065-quiz-grant-revocation.md).

In the candidate workspace, [interview permissions](decisions/0064-interview-grant-revocation.md) remain available for revocation when feedback is unavailable. Test sharing, withdrawal and re-sharing with synthetic accounts.

Run `npm.cmd run privacy:media` to review [host-wide recording counts](retention-inventory.md#recording-preview). Expired folders can remain on disk while the worker is offline. The report is read-only and does not establish that backups or other copies have been erased.

The [storage fault rehearsal](decisions/0061-worker-storage-isolation.md) in `scripts/check-media-recovery.py` stalls discovery, checks that deadline and peer expiry still run, then restores storage and checks that a pending transcript is scheduled once.

The same script tests [simultaneous room cutoffs](decisions/0062-independent-room-cutoffs.md) with a held room lock, a blocking encoder and shutdown. It checks late frames, admission capacity and the playback restriction after a finalization timeout. These fixtures simulate timing faults. The browser scenarios separately exercise real encoding and playback.

After the media setup, run `python -B scripts/check-media-recovery.py`. This checks interrupted recording visibility, [per-speaker transcription failures](decisions/0058-transcript-coverage.md), legacy corrections, restart processing with a simulated transcript, self-approval denial, expired reads and cleanup in a temporary directory. The WebRTC browser suite separately exercises real local Whisper on synthetic speech.

Use the [setup guide](../README.md) and synthetic identities. Run `npm.cmd test` to create the isolated test database. The contention check issues 20 submissions across ten attempts, ten booking requests against one slot, then 32 practice requests against the daily budget. It asserts cardinality and authorization. This is a small local burst with no hosted performance target.

After tests disconnect, run `node scripts/rehearse-recovery.mjs` against the local development URL. This requires local database creation rights. It copies only `linkus_test` into a new temporary database, restores that snapshot into a second fresh database, compares row counts and order-independent content fingerprints for every public table and counts enabled application triggers. Only the uniquely named new copies are removed. This does not test portable backups, disk failure, point-in-time recovery, private files or hosted recovery objectives.

On 2026-12-12 EXPLAIN ANALYZE on the synthetic database showed a primary-key scan for slot lookup (0.048 ms) and sequential scans for a single attempt (0.095 ms) and a saved-grant filter with no matches (0.055 ms). PostgreSQL allowed 100 connections. The application reuses a Prisma client per process. These tiny samples do not justify new indexes, caching or a separate recruiting service. Repeat with representative distributions and deployment-wide connection budgets before sizing infrastructure.

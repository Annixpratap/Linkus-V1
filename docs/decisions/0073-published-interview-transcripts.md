# ADR 0073 · Candidate-published interview transcripts

Accepted for local synthetic use on 2026-12-14 (Asia/Calcutta) by explicit owner instruction.

## Context

The owner restated the product vision: hiring teams should be able to read the interviews a candidate gave, not only the score. Listings previously exposed one candidate-selected line. The owner chose to keep per-company opt-in discovery, to let candidates publish the full transcript after approving it, and to save and rate mock interviews privately (a separate task).

## Decision

- When listing a reviewed interview, a candidate may tick "Publish this full transcript". The server re-reads the worker report, requires the candidate's own view, applies accepted corrections, labels lines only as Candidate or Interviewer and refuses publication while any correction is pending.
- The approved lines are copied onto each listing grant (`InterviewEvaluationShare.listingTranscript`). A database check requires a listing. Revoking the grant clears the copy, so the next employer request no longer returns it. The copy outlives the 24-hour media expiry, like the existing excerpt.
- Employers see the transcript only through the existing grant-scoped leaderboard query. Recordings, private interviewer observations, conflict declarations and verification evidence stay excluded.

## Alternatives

- Keep excerpts only: rejected by the owner.
- Store one transcript per evaluation shared by all grants: rejected because AGENTS.md binds employer evidence to the exact grant.
- Open discovery to all verified companies: declined by the owner on 2026-12-14.

## Consequences

Interviewer turns become employer-visible when a candidate publishes. Recording consent wording and interviewer agreement to this disclosure need owner and privacy review before real-candidate use. Publication is unavailable after the worker transcript expires.

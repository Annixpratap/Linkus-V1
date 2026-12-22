# ADR 0076 · Close interviews left in progress

Accepted for local synthetic use on 2026-12-15 (Asia/Calcutta) by explicit owner instruction: auto-close them and allow evaluation.

## Decision

- An interview still `IN_PROGRESS` 60 minutes after its scheduled end becomes `COMPLETED` and its meeting link is cleared, exactly as a manual completion. It stays eligible for the interviewer's evaluation; it is not treated as a no-show.
- `closeOverdueInterviews()` runs on read: before the candidate and interviewer workspaces load, and inside session listing, interviewer totals and the evaluation queue. A cheap existence check skips the transaction in the normal case. A transaction-scoped advisory lock lets one caller close sessions while concurrent callers skip, and the guarded `UPDATE ... WHERE status = 'IN_PROGRESS'` closes each session once.
- Each closure writes `INTERVIEW_SESSION_AUTO_COMPLETED` with the session's interviewer as actor (audit rows require a user) and a detail stating it was automatic, so it is distinguishable from `INTERVIEW_SESSION_COMPLETED`.
- Labels: interviewers see "Ended · mark complete or it closes within the hour"; candidates see "Ended · closing shortly".
- The evaluation queue shows the five most recent waiting interviews with a count of the rest, and folds each scoring-guide form, because closing many stale sessions at once made the page very large.

## Alternatives

- Background worker: none runs Node code today; read-time closure needs no new process.
- Treat overdue sessions as no-shows: declined by the owner.

## Consequences

A session closes only when someone loads an interview view after the grace period. The interviewer page still renders a reschedule list per session, so it grows with open slots × sessions; the accumulated local test database makes this visible.

# ADR 0074 · Saved and rated private mock interviews

Accepted for local synthetic use on 2026-12-14 (Asia/Calcutta) by explicit owner instruction. Partly supersedes [ADR 0043](0043-private-practice.md), which kept practice text out of persisted records.

## Decision

- Each mock interview turn (question, answer, feedback, next question) is saved to `PracticeSession` and `PracticeTurn` as it happens. Later turns must match the saved answers and questions exactly, in the candidate's own unfinished session, or the server refuses them.
- On the third turn the session is completed with a **practice rating**: the number of the scenario's study points the answers address by explicit terms, out of the total. It uses the deterministic lexical check, skips copied, fragmentary and contradictory turns, and does not judge correctness. The interface says so.
- Only the candidate can read or delete their sessions. Sessions expire after 90 days; expired rows are deleted when the candidate next opens practice, and all rows are deleted with the account. Unfinished sessions are never listed and expire the same way.
- No employer query, leaderboard, evaluation, grant or rating references these tables. The leaderboard stays ranked only by professional-reviewed interviews.
- The development seed clears demo accounts' practice budgets and history so repeated local runs on one day stay reproducible.

## Alternatives

- Show the AI rating to employers or use it for ranking: declined by the owner; AI feedback has not been validated against human reviewers.
- Keep practice unsaved: declined by the owner.
- Let the client submit a finished transcript for saving: rejected because the server must not trust client-supplied feedback or answers.

## Consequences

Practice answers are now personal data at rest. The 90-day period is a provisional local default; the privacy contact and retention schedule must approve it before real-candidate use. Expiry runs on read, not on a schedule, so a candidate who never returns keeps expired rows until account closure or a future worker sweep. With a configured local model, the saved feedback is model output.

# Next implementation spec: candidate assessment and booking acceptance

Date: 2026-12-12 (Asia/Calcutta)
Task: P1-07 local candidate usability and synthetic acceptance.
Status updated on 2026-12-12. Local expiry, rollback, resume, booking isolation and contention checks passed. Follow [the product audit](product-completion.md) for remaining release conditions.

## Implementation evidence — 2026-12-12

The single timer now precedes the questions in document order (ADR 0036). Synthetic Noah's active Backend assessment was inspected at 390px and 1440px: one visible timer above the first question, no horizontal overflow, and keyboard save focus restored. Screenshots were inspected. Booking labels include the visible words “Book this time” plus slot details. A new existing-suite regression publishes an Alex slot, books it as Maya, verifies removal from availability and confirms the session in both workspaces. Its 390px and 1440px screenshots were inspected. All five browser workflows passed on `linkus_e2e`; lint, typecheck and production build passed.

Next bounded acceptance task: failed save rollback and deliberate focus changes, two-minute warning and expired states, plus direct unauthorized-session and duplicate-booking checks. These branches were not exercised in this session. The earlier 14/14 service-suite result remains dated to the preceding verification session; it was not rerun for this presentation change.

## Outcome

A dummy candidate can understand the time limit before answering, save and resume answers by keyboard, and book an approved interview slot without ambiguous actions. Preserve the current editorial palette, type hierarchy and simple controls. This spec extends ADR 0035 and the availability rules in ADR 0020.

## Implementation order

2026-12-12 follow-up. Browser acceptance now exercises keyboard rollback, reload, warning and server expiry against a fresh synthetic version. See HN.md/context.md for actual run results. The attempt boundary remains candidate and published version per ADR 0028.

1. Inspect the current diff, roadmap, handover and local Next.js guides. Preserve existing work. Capture the current quiz at 390px and 1440px with an active synthetic attempt.
2. Move the single countdown before the question list in document order, using the existing `quiz-deadline` styles. Do not duplicate live timers or use CSS ordering that conflicts with keyboard order. Keep the timer role and live announcements off. Keep the server deadline authoritative. Verify the warning state at two minutes and the expired state; never change server timing for a visual preview.
3. Verify save success and failure by keyboard: the selected radio regains focus only when focus fell to the body, errors preserve the previous saved answer, and deliberate focus changes are respected. Verify refresh resumes the same attempt and finalization produces one result. Keep one attempt per assessment.
4. In the isolated browser database, use synthetic Alex and Sam to submit and approve a domain application when needed. Publish a future 60-minute slot with an explicit IANA timezone. Sign in as Maya in a separate browser context; confirm the booking control names the domain, interviewer, date and timezone, then book it and verify the session in both participant workspaces.
5. Confirm the booked slot cannot be booked again, another candidate cannot view the private session, and employers receive no meeting links, resume, transcript or private observations. Use existing feature-service tests for transaction races; add a regression only for an uncovered behavior.
6. Inspect 390px and 1440px screenshots, keyboard order, pending/error/empty states and horizontal overflow. Run relevant lint, typecheck, build and existing tests. Record exact results and skipped checks in the handover before marking this slice done.

## Code boundaries

- Quiz: `src/app/candidate/attempts/[id]/quiz.tsx`; styles at their existing source in `src/app/globals.css`.
- Booking: `src/app/candidate/interview-booking.tsx`; interviewer availability UI and interview feature services remain authoritative.
- Shared actions: `src/app/action-form.tsx`. Accessible action names must still contain the visible action text.
- Browser evidence: `tests/browser/`; artifacts stay ignored. Never reset the normal development database to prepare test scenarios.
- No schema change is expected. If an invariant requires one, add a migration and document the reason; never edit an applied migration.

## Acceptance evidence

Record the tested revision/date, dummy identities, isolated database, viewport sizes, successful flows and failures. A passing repeat run that starts with an already finalized result does not prove a fresh attempt was exercised. Clearly state which branches actually ran. Full screen-reader or accommodation approval requires separate review.

## Remaining completion sequence

| Order | Deliverable | Requirement to close |
| --- | --- | --- |
| 1 | This P1-07 usability slice | Rendered timer and booking evidence, keyboard and authorization checks |
| 2 | P1-05 live identity | Owner-configured Clerk and invited accounts; email/password, Google and GitHub acceptance, recovery and conflicting-binding denial |
| 3 | P1-06 privacy operations | Verified public contact and responsible operator; reviewed closure/retention implementation and private storage lifecycle |
| 4 | P2-04 delivery | Approved meeting/email providers, credentials, retries and delivery failure evidence |
| 5 | P2-08 transcript | Approved consent, capture provider, region, retention and withdrawal policy, then implement the slices in `interview-evidence-plan.md` |
| 6 | Pilot release | Reviewed assessment content, accessibility acceptance, remote CI, backup restore, operator ownership and explicit owner approval |

Keep rubric-based domain interview scores separate from quiz results. Do not introduce Elo or automatic transcript scoring as an incidental completion task. Local Phase 3 scope is in ADR 0043. A general request to finish the project does not supply provider credentials or establish privacy operators; keep those facts explicit and continue independent local work.

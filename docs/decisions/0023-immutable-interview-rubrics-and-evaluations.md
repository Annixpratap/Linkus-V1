# ADR 0023: Immutable interview rubrics and private evaluations

Date: 2026-11-26 (Asia/Calcutta)
Status: accepted for local synthetic-data implementation under the Phase 2 engineering authorization; owner approval remains required before real-candidate use.

## Context

P2-05 requires immutable rubric versions, anchored 0–4 criteria, weights totaling 100, private interviewer observations, review before publication, and the score formula `sum(weight × rating / 4)`. Interview sessions and employer result DTOs already exist; interview scoring must not leak into the quiz result surface.

## Decision

- Administrators create domain-scoped rubrics and numbered draft versions. Each criterion contains a title, description, positive integer weight, position and five anchored descriptions for ratings 0 through 4. A version must contain 1–20 criteria with weights totaling 100 before publication.
- Published rubric versions and their criteria are immutable in the database. Corrections require a new version; rubric references keep old evaluations interpretable.
- Only the active interviewer assigned to a `COMPLETED` session, with current domain approval, may submit an evaluation using the newest published rubric version for that domain. Ratings must cover every criterion exactly once, be integers 0–4, and observations are bounded to 2,000 characters.
- The service calculates the weighted score server-side, records the evaluator and evaluation status as `SUBMITTED`, and prevents edits after submission. An active administrator explicitly publishes a submitted evaluation; only the candidate assigned to that session can then read the score, criterion ratings and observations.
- Employer result DTOs and queries remain unchanged. No employer can read interview evaluations in P2-05. Reviewer correction histories and new sharing grants are deferred to P2-06.

## Alternatives

- Trust a score or rubric version sent by the browser: rejected because all scoring inputs and eligibility checks must be validated server-side.
- Reveal evaluations immediately on interviewer submission: rejected because reviews require administrator publication.
- Edit a published rubric or submitted evaluation in place: rejected because past scores must remain interpretable and auditable.
- Add interview scores to quiz result DTOs: rejected because they have different authorship, validation and privacy rules.

## Consequences and limits

Rubric versions and evaluation submissions can be audited independently from quiz results. Minimum criterion count and observation length are bounded engineering defaults for local data. There is no calibration workflow, correction/revision history, conflict review or employer sharing yet; those belong to P2-06. All rubric content and evaluations remain synthetic until the owner approves the pilot policy.

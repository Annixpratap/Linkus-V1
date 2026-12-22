# ADR 0075 · Friction reduction across candidate, recruiter and interviewer workspaces

Accepted for local synthetic use on 2026-12-15 (Asia/Calcutta) on owner instruction to research hiring pain points and remove friction.

## Context

External surveys (vendor-sponsored, directional) report that recruiters now handle roughly 290 applications per hire, distrust self-reported and AI-written resumes, and trust work samples and structured interviews most; candidates are commonly ghosted and receive no feedback. A rendered audit found the candidate workspace at about 30,000px and the interviewer workspace at about 55,000px because lists were unbounded, the candidate's path to being discoverable was invisible, recruiter status was hidden inside collapsed rows, and copy used internal terms (grant, revision, rubric version, operator).

## Decision

- **Candidate:** a five-step "path to being found" (project, practice, book, scored, listed) derived server-side, with one next action. Interviews and feedback come before the quiz catalog. Lists show the latest few and collapse the rest. Booking redirects to a confirmation on the workspace. Plain language replaces internal terms. The listing form can fill from any saved project and stop listings inline.
- **Recruiter:** each leaderboard row shows rank as "N of M" within its comparable group, per-criterion ratings, shortlist and contact status with dates; scores use one decimal, truncated. "Shortlist only" filters the board. Listed candidates no longer repeat in the separately shared list. Back links from a quiz report keep the recruiter's filters through a whitelisted return path.
- **Time to shortlist:** the explicit "Start timed review" control is removed. Opening a leaderboard profile starts the timer once; shortlisting stops it as before. Quiz reports and unlisted interview reports no longer start a timer, so the admin measure now covers leaderboard reviews only.
- **Interviewer:** sessions split into "Needs your action" and "Later", five each, with per-session options collapsed. Sessions still open an hour after their start read "Ended · mark complete". Calibration cases collapse to one open at a time.
- **Demo data:** the development seed adds three dedicated synthetic candidates listed with Northstar after a published project interview, so the recruiter leaderboard is populated. Test accounts are unaffected.
- `AuditEvent(targetId, action)` is indexed because contact dates are read from audit events.

## Alternatives

- Keep the timed-review button: rejected because it exposed measurement mechanics to recruiters.
- Paginate every list server-side: deferred; disclosures bound the rendered height with existing queries. Services still load up to their existing limits.

## Consequences

Browser tests now expand disclosures before locating rows.

## Follow-up · 2026-12-15

- **Overlapping queries:** the `pg` warning came from Prisma fetching sibling relations concurrently on one interactive-transaction connection. Three reads now load those relations in sequence and assemble the same shape: the leaderboard profiles, the candidate dashboard attempt page (two reads in the same RepeatableRead batch, merged by attempt) and `operateAttempt`. The quiz lock, ownership check and scoring order are unchanged. Unit and browser runs report no warnings. Prisma's `relationJoins` preview would remove the cause globally but changes every query; it is not enabled.
- **Quiz catalog:** in the all-tracks overview each track folds to one line with its quiz and completion counts. A track opens when selected, matched by search or holding an unfinished quiz.
- **Review timer:** a browser test resets a seeded listing, opens the profile, checks the timer starts once and survives reopening, and that shortlisting completes the measure.
- **Still open:** sessions left in progress after their hour are labelled "Ended · mark complete" but never close automatically. Automatic closure affects evaluations and no-show handling and needs an owner decision.

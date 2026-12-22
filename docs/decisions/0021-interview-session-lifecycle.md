# ADR 0021: Audited interview session lifecycle

Date: 2026-11-26 (Asia/Calcutta)
Status: accepted for local synthetic-data implementation; owner approval remains required before real-candidate use.

## Context

P2-02 introduced approved interviewer availability and transactional booking. The roadmap requires participant cancellation/rescheduling, permission and approval checks at delivery, attendance/completion, and upcoming sessions. ADR 0018 proposes provisional local rules: a 24-hour self-service change cutoff, one reschedule, a 15-minute no-show grace period, operator review without automatic penalties, and reassignment when interviewer approval is revoked. Those rules are not approved real-candidate policy.

## Decision

- Add an additive migration with a one-reschedule counter and a database check that permits a no-show outcome only after the session enters `NO_SHOW_RECORDED`.
- Keep session and slot mutations in the interview feature service. Re-read records under row locks, validate active identity and participant/operator scope, use the database clock for cutoffs, reserve replacement availability and update the session atomically.
- Candidate or assigned interviewer may cancel or reschedule a scheduled session until 24 hours before it starts. Self-service rescheduling is limited to once and stays within the same domain. The interviewer may reschedule only to their own approved slot; a candidate may choose another approved interviewer. Old availability is cancelled rather than reopened, and the old/new UTC schedule, slot and interviewer IDs are retained in an audit event.
- Interviewers may move a session from `SCHEDULED` to `IN_PROGRESS` only during the scheduled interval and from `IN_PROGRESS` to `COMPLETED` after active-account and domain-approval checks. The meeting URL remains unavailable in these pages.
- Either participant may request no-show review after the 15-minute grace period. The report does not assign fault. An active administrator records one of candidate no-show, interviewer no-show, no fault found, or inconclusive; the outcome is audited and has no automatic penalty.
- When an application is rejected, future scheduled sessions for that interviewer/domain move to `REASSIGNMENT_REQUIRED` in the same transaction. An active administrator may reassign to an open slot held by an active, approved interviewer in the same domain, or cancel the session. Both paths audit the operator and update slot/session state atomically.
- Candidate and interviewer workspaces show participant-scoped session summaries. The admin workspace shows operator queues. No employer DTO or query is expanded.

## Alternatives

- Let clients submit status, participant IDs, policy timestamps or approval state: rejected because those values are not trusted.
- Reopen a cancelled booking slot after a session moves: rejected because previously published time must not silently become bookable again.
- Infer no-show fault or apply a penalty: rejected; an operator review is required.
- Add a separate immutable schedule-history table: deferred. The existing audit event stores old/new UTC times and slot/interviewer IDs for this bounded local slice; a normalized history model can be considered if audit reporting needs queryable revisions.
- Expose meeting links or send notifications here: deferred to P2-04, which must establish provider authorization and explicitly configured delivery first.

## Consequences and limits

Session lifecycle actions are transactional and audited. Existing session lists are capped at 100 without pagination. There is no meeting-link access, notification delivery, automatic policy enforcement outside these service actions, or employer visibility. These provisional defaults must be reviewed before pilot use. Local lint, typecheck, production build, migration and targeted workflow verification are recorded in `HN.md/context.md`; they do not close Phase 1, OAuth, pilot or deployment gates.

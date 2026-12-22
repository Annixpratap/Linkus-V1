# ADR 0018: Start Phase 2 and model interview sessions

Date: 2026-11-26 (Asia/Calcutta)
Status: accepted for local synthetic-data model implementation with provisional defaults; owner approval remains required before real-candidate use.

## Context

The Phase 1 exit gate remains open. Live OAuth acceptance was explicitly deferred for local-only development; the pilot policy register still needs owner decisions; visual acceptance and several operational checks also remain open. These are pilot/release gates, not a technical dependency for documenting Phase 2 design.

The owner explicitly instructed the team to begin Phase 2 and work on remaining Phase 1 items in parallel, then asked the team to continue until the work is complete. The roadmap says P2-01 must decide interview duration, cancellation/rescheduling, no-shows, approval revocation, conflicts and meeting provider before any schema migration. No owner-selected values were supplied, so the following implementation defaults are engineering choices for local synthetic-data development, not approved real-candidate policy.

## Decision

Begin P2-01 model implementation in parallel with the unresolved Phase 1 work using the provisional defaults below. Keep the pilot use of those policies behind an owner-approval gate. Do not mark Phase 1 complete, close any Phase 1 exit gate, authorize real-candidate use, or start deployment.

Use the following provisional defaults only for local development with synthetic data. These are not adopted policy for real candidates:

| Topic | Provisional local implementation default | Owner decision needed before real-candidate use |
| --- | --- | --- |
| Session length | One fixed 60-minute session. Adjacent slots are allowed; no implicit buffer is applied. | Accept 60 minutes and decide whether the pilot needs a buffer between sessions. |
| Cancellation and rescheduling | Candidate or interviewer may self-serve cancel/reschedule until 24 hours before start. Allow one self-serve reschedule per booking. Inside 24 hours, route changes through an operator; do not apply an automatic penalty. | Accept/edit cutoff and reschedule limit; name the operator for late changes. |
| No-show | Apply a 15-minute grace period. Either participant may report a no-show; move the session to `NO_SHOW_REVIEW`. An operator records the outcome. Never infer fault or apply an automatic score/penalty. | Accept/edit grace period and name the operator who resolves reports. |
| Interviewer approval revoked | Immediately stop new bookings. Mark future assigned sessions `REASSIGNMENT_REQUIRED`; an authorized operator must reassign or cancel them. Do not silently leave a revoked interviewer assigned. | Accept the reassignment rule and define who contacts participants. |
| Conflicts | Database-backed overlap prevention applies to both interviewer and candidate. An interviewer who knows of a personal/professional conflict recuses before the session; an authorized operator reassigns. | Accept conflict declaration and recusal scope; define operator escalation. |
| Meeting provider | Defer a vendor integration. For the initial slice, an assigned interviewer may provide an HTTPS meeting URL from an approved provider; keep it visible only to the candidate, assigned interviewer and authorized operators. No recording by default. | Select/approve allowed provider(s), or choose an integration and owner for its credentials. |

State machine:

```text
SCHEDULED -> IN_PROGRESS -> COMPLETED
SCHEDULED -> CANCELLED
SCHEDULED -> REASSIGNMENT_REQUIRED -> SCHEDULED (replacement assigned)
SCHEDULED -> NO_SHOW_REVIEW -> NO_SHOW_RECORDED (operator records outcome)
```

`CANCELLED`, `COMPLETED` and `NO_SHOW_RECORDED` are terminal. Rescheduling retains an audit event containing old and new UTC times and actor; it never erases the prior schedule. A no-show report is not itself an adjudicated finding; an operator records the disposition without an automatic penalty. Only the candidate, currently assigned interviewer and authorized operator may see the meeting URL; employers receive no interview session or link by default.

Permissions for later workflow services: candidates can book an available slot for themselves, view their own sessions, and use allowed cancel/reschedule actions. Interviewers can publish availability only while actively approved for that domain, see assigned sessions, and record attendance or report a conflict/no-show. Administrators/operators can reassign, cancel and resolve no-show reports, with an audit event. Every operation must recheck active identity and domain approval on the server.

Store scheduled instants in PostgreSQL `TIMESTAMPTZ`. The additive P2-01 model migration stores the candidate, interviewer, domain, time range, fixed 60-minute duration, lifecycle state and optional HTTPS meeting URL. It does not implement booking or transition services. P2-02 must define timezone display, DST ambiguity handling, and transactional overlap prevention before booking implementation. No route or UI returns a meeting URL until a later slice establishes provider allow-listing and participant authorization.

## Alternatives

- Keep Phase 2 design entirely blocked until every Phase 1 pilot decision is complete: rejected by the owner’s explicit instruction to begin Phase 2 work in parallel. Pilot and release gates remain open.
- Immediately select a commercial meeting provider: deferred because it introduces account credentials, consent, data handling and vendor configuration without an owner choice.
- Automatically penalize no-shows or cancel sessions when approval is revoked: rejected in this proposal because the action can be mistaken or disrupt participants without review and communication.

## Consequences

Phase 2 implementation can advance while Phase 1 gaps remain visible. The defaults are for local synthetic development only and may be superseded before real-candidate use. This ADR authorizes a minimal additive session model; it does not enable booking, notifications, video/recording, or employer access. The owner must accept or edit each policy and select the allowed meeting-provider approach before a real-candidate pilot. Phase 1 exit, pilot and deployment remain separate gates.

# ADR 0022: Participant-only meeting links and disabled notification outbox

Date: 2026-11-26 (Asia/Calcutta)
Status: accepted for local synthetic-data implementation; provider selection and any outbound delivery require later owner approval.

## Context

P2-04 needs meeting details visible only to interview participants/authorized operators and notification jobs with idempotency, retry/backoff and delivery status. No meeting provider or allowed host has been selected. No email/SMS provider, credentials, sender identity, retention policy or permission to contact real participants is configured. The user authorized local Phase 2 engineering, not external message delivery.

## Decision

- Interviewers may add or remove a URL only for their own scheduled/in-progress session while active and approved for that domain. Require HTTPS, no URL credentials or fragment, default HTTPS port, and exact hostname membership in `INTERVIEW_MEETING_ALLOWED_HOSTS`. An empty host list rejects all links. Never log or audit the URL; audit the host name only.
- Return the meeting URL only through participant-scoped interview-service DTOs for active scheduled/in-progress sessions. Interviewer reads also recheck current domain approval. Rescheduling/reassignment clears a previous link. Employer and operator DTOs do not include it.
- Add a transactional `InterviewNotification` outbox row for both participants on booking, cancellation, reschedule, reassignment, no-show review/resolution and meeting-link changes. Payload contains only event type, domain label and UTC start time; the URL, recipient email, answers, results and private references are not copied into it. Email is resolved from the current account only at dispatch time.
- Outbox keys are unique per session/event/occurrence/recipient. The worker claims rows using `FOR UPDATE SKIP LOCKED`, leases them, calls a provider with the idempotency key, and records `DELIVERED`, `RETRY` or terminal `FAILED`. Retry delay is capped exponential backoff with eight maximum attempts. Expired leases recover after worker failure. Only a safe error class is persisted.
- `INTERVIEW_NOTIFICATIONS_ENABLED` defaults to `false`; dispatch also requires an injected provider implementation whose contract requires idempotency-key support. No provider adapter or scheduled worker is configured in this project, and no messages are sent by this change. An owner must explicitly authorize delivery and select/configure the provider before outbound use.
- No recording, transcript or provider integration is added.

## Alternatives

- Pick a meeting or mail vendor without owner direction: rejected because it creates account, privacy, terms, credential and data-location decisions.
- Accept any HTTPS host: rejected because a mistyped or attacker-controlled domain could capture candidate traffic.
- Put the meeting URL in notification content: rejected because notifications can be forwarded or retained outside Linkus; recipients must sign in to see the link.
- Send synchronously in booking/cancel actions: rejected because provider failures would make core scheduling unreliable and duplicate submissions hard to control.
- Make the local smoke provider a deployable adapter: rejected because test success must not imply consent or actual delivery readiness.

## Consequences and limits

Link authorization, URL handling and outbox intent can be checked locally without contacting a provider. Real hostnames, provider adapter, sender and delivery authorization are still required before actual notifications. Outbox rows have no cleanup/retention process yet. Notification delivery is not visible to users and there is no scheduled worker. No external message was sent as part of this decision.

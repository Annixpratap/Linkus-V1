# Interview delivery configuration

P2-04 supports meeting-link storage behind an exact-host allowlist and records notification intent in a transactional outbox. Both features are disabled for outbound use by default.

## Meeting links

Add comma-separated exact DNS hostnames to `INTERVIEW_MEETING_ALLOWED_HOSTS` only after the owner approves the provider and its use. For example, a host entry would be just `meet.example.com`, not a URL or wildcard. The default empty value rejects every link. Link writes require the assigned active interviewer and current approval for the interview's domain. Only the candidate and the currently approved assigned interviewer receive a link in their session view. Links are removed from a session when it is rescheduled, reassigned, cancelled, completed, or moves into no-show review.

No host is approved in this repository yet. Do not add a real provider hostname until the owner records that choice and any relevant privacy/retention terms in a dated decision.

## Notifications

The outbox is populated in the same transaction as relevant interview changes. `INTERVIEW_NOTIFICATIONS_ENABLED` defaults to `false`; no sender adapter or scheduled worker is configured. The dispatcher requires both an enabled flag and a provider implementation whose `send` method honors the supplied idempotency key. Do not enable a real adapter or deliver notifications until the owner explicitly approves the provider, sender, recipients, message content, retry behavior, and data retention.

The outbox stores event type, domain label, UTC start time, recipient account ID, state, attempts and safe failure class. It never stores meeting URLs or recipient email addresses. Recipient email is looked up from the account only when a configured adapter dispatches a row. Provider errors and message content must not be logged.

Decisions: [ADR 0022](decisions/0022-interview-delivery-and-notifications.md) and [ADR 0024](decisions/0024-clear-terminal-interview-links.md).

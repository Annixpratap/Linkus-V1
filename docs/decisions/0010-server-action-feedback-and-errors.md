# ADR 0010: Return safe, recoverable form action state

Date: 2026-11-25 (Asia/Calcutta)
Status: accepted for Phase 1 implementation.

## Context

Server actions previously allowed expected validation and duplicate-submission errors to escape into a generic route error boundary. Forms had no pending or success state, and malformed assessment question JSON threw before feature-service validation could provide a useful response. `optionalActor()` also treated all database/service failures as an anonymous session.

## Decision

Use a shared client `ActionForm` built on React `useActionState` for user-submitted mutations. The form retains uncontrolled field values after an action error, disables its fields and submit buttons while pending, and announces action-specific success or safe error text. Parse draft JSON with an explicit malformed-input response, while keeping Zod validation and all permission checks in the feature services.

Authenticate before entering the action error boundary so Next.js redirect control flow remains intact. Convert known Zod, access, duplicate and publication-state failures to user-facing messages. Log unexpected server-action failures with only the action name, error class and safe error code; never include submitted values, answers, or private references. `optionalActor()` returns anonymous only for the known `AccessError`; unexpected failures propagate. API requests return 400 for malformed/invalid input, 404 for access failures, and 500 for unexpected failures.

## Alternatives

- Keep throwing errors into the route boundary: rejected because valid users lose their entered values and receive no actionable recovery guidance.
- Trust browser validation as the only validation: rejected because direct server-action/API requests can bypass browser constraints; service validation remains authoritative.
- Catch every error and report it as validation: rejected because operational failures would be hidden as user mistakes.
- Catch `redirect()` with the other action failures: rejected because Next uses redirects as control flow and the user would see a false failure.

## Consequences

Mutation forms have consistent pending and feedback behavior with minimal client-side state. Existing service-level permissions and constraints remain authoritative. Unexpected failures remain visible to server diagnostics without logging private input. Browser verification covered malformed draft JSON feedback and value retention; application tests were not rerun by request. Additional form behavior should continue to use the shared action state component.

# ADR 0017: Log unexpected attempt API failures safely

Date: 2026-11-26 (Asia/Calcutta)
Status: accepted for local P1-07 implementation; hosted log handling remains open.

## Context

The attempt API returned a generic server error for unexpected failures, and the existing P1-07 outcome event did not distinguish failure classes for operators. Other expected access and validation failures already have explicit handling. Logs must not expose candidate identity, attempt identifiers, answer data, question content, keys or private review material.

## Decision

For unexpected exceptions caught after attempt API processing begins, write a structured `attempt_api_unexpected_error` event with the validated operation (or `unvalidated`) and the exception class name (or `UnknownError`). Continue returning the existing generic client error for unexpected failures. Do not log exception messages, stack traces, request/response bodies, identifiers, or assessment content. Expected `AccessError` and `ZodError` outcomes are not error-logged.

## Alternatives

- Log full exception messages and stacks: rejected because dependency or database errors can include query data, connection details or other sensitive context.
- Return internal exception details to the client: rejected because it leaks implementation and operational information.
- Add a logging/observability service now: deferred until hosting, access controls, retention and an accountable operator are selected.

## Consequences

Local operators can distinguish unexpected failures from expected access/validation responses by operation and error class while the client receives no internal details. This does not capture failures that occur before the route's processing `try` block, persist events, provide correlation, or configure hosted access/retention/alerting. P1-07 remains open.

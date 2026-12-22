# ADR 0016: Emit safe attempt outcome and latency events

Date: 2026-11-26 (Asia/Calcutta)
Status: accepted for local P1-07 implementation; hosted monitoring remains open.

## Context

P1-07 asks for useful submission failure and latency measurements without exposing answer keys, raw answers or private assessment content. The attempt API already centralizes save and submit operations and returns explicit HTTP outcomes. No hosted metrics or logging backend has been selected.

## Decision

For validated `save` and `submit` operations, emit one structured console event when the route returns. Include operation, HTTP status, coarse outcome (`success`, `rejected` or `error`) and elapsed milliseconds. Do not include user or attempt identifiers, submitted answers, question identifiers, keys, references, or response bodies. Do not log `read` operations.

## Alternatives

- Log request/response bodies or identifiers to diagnose individual submissions: rejected because these values can expose candidate activity and assessment content and are not necessary for aggregate failure/latency signals.
- Add a metrics vendor, database table or dashboard now: deferred because hosting, data retention, operational ownership and alert requirements are unresolved.
- Measure only successful submissions: rejected because rejected and failed operations are needed to understand operational behavior.

## Consequences

Local process logs provide basic outcome and elapsed-time evidence without recording candidate content. This is not durable or aggregated telemetry: logs can be lost, no alerting or service-level objective exists, and requests rejected before an operation is validated are not counted. A hosted monitoring design must define access, retention, aggregation, privacy and responsible operators before a pilot. This decision does not close P1-07 or authorize deployment.

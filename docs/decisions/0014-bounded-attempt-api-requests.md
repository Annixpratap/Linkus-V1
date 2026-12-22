# ADR 0014: Bound and validate attempt API requests

Date: 2026-11-26 (Asia/Calcutta)
Status: accepted for Phase 1 operational hardening.

## Context

The attempt route checked same-origin writes, authenticated the user and relied on service validation, but parsed unbounded request JSON into memory before validating its shape. Browser requests contain only a small operation and, for saves, two IDs.

## Decision

Cap attempt request bodies at 16 KiB. Check a declared content length before reading and enforce the same limit while streaming when the header is absent or inaccurate. Require `application/json`; parse only the exact `read`, `submit`, or `save` shapes, with bounded nonempty answer IDs. Reject excess bodies with 413, unsupported content types with 415, and malformed schemas/JSON with 400. Keep origin checking, session authentication and feature-service role/ownership/answer validation.

## Alternatives

- Keep `request.json()` without an explicit limit: rejected because it buffers an arbitrary body before domain validation.
- Trust only `Content-Length`: rejected because it may be absent, inaccurate, or excluded by a streaming transport.
- Validate only in the route handler: rejected because the feature service remains the authority for domain and ownership rules.

## Consequences

The route rejects oversized input before JSON parsing and allocates at most the configured byte limit for request content. The cap is comfortably above the current compact answer payload. If future operations legitimately need larger payloads, review them explicitly rather than silently increasing this limit. Lint and typecheck passed; no test suite was added or run.

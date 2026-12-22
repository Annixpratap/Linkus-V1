# ADR 0032: Verified privacy operations and closure boundary

Date: 2026-11-28 (Asia/Calcutta)
Status: design accepted for future local implementation; closure execution is not implemented.

## Context

ADR 0031 provides local authenticated request intake but no response or completion path. A request can concern access, personal-data correction, erasure, grievance or account closure. Existing account, assessment, interview, audit and file relationships make immediate hard deletion unsafe. No verified public privacy contact or named operator exists.

## Decision

- Treat request intake, identity verification, access closure, physical deletion and confirmation as distinct audited stages. A request never changes account access by itself.
- Require a fresh session bound to the provisioned numeric GitHub identity for destructive requests; email alone never verifies ownership. An authorized, accountable operator reviews scope and holds.
- On approved closure, a single server-owned transaction must revoke active access and shares, address pending sessions and notifications, and create idempotent deletion intents. Physical evidence/file deletion follows category due dates, retryable workers, trigger-safe migrations and backup replay.
- Keep an immutable transition history. Future operator statuses and closure jobs require additive migrations because the current request table accepts only `OPEN`.
- Production intake remains disabled until a verified contact, operator, response/delivery mechanism and closure implementation have evidence. No placeholder contact or legal response promise is published.

## Alternatives

- Delete `User` and related rows directly: rejected because required FKs, immutable interview records, local file storage and backups would leave incomplete or inconsistent erasure.
- Deactivate a user and call it full deletion: rejected because linked evidence and audit identifiers can still identify the person.
- Let any admin resolve a request without recording actions: rejected because data-rights outcomes need accountable, reviewable evidence.

## Consequences

The next engineering slice can add local operator transitions and idempotent closure state, but it cannot claim real-candidate readiness without the named operator, live identity verification and storage/backup decisions. The detailed sequence is in the [account-closure operations plan](../account-closure-operations-plan.md). This refines ADR 0031 without changing ADR 0029 retention periods or enabling deletion.

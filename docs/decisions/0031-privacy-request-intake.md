# ADR 0031: Authenticated privacy request intake

Date: 2026-11-28 (Asia/Calcutta)
Status: accepted for local synthetic development; real-candidate operation remains gated.

## Context

ADR 0029 requires a separate path for personal-data questions, correction and erasure requests, grievances, and account closure. The pilot does not permit assessment-score corrections or extra time. The retention design identifies restrictive foreign keys, immutable interview records, private résumé files, audit actors, and backup replay as reasons not to treat a request as immediate deletion. No verified privacy contact or accountable operator has been named.

## Decision

- Add an authenticated, role-neutral request page. Request types are access/question, personal-data correction, erasure, grievance and account closure. The page must explain that assessment scores cannot be corrected through this path and that submitting a closure request does not close or delete the account.
- Collect only a bounded optional description (at most 1,000 characters) and request type. No attachments, résumé copies, answer contents, or secrets. Store the owner ID and timestamps. The requester sees only their own history; active administrators see a bounded private intake queue.
- Requests enter `OPEN` and have no completion action in this slice. A database partial unique index prevents more than one open request per owner/type, including concurrent submissions. The service owns authorization, input validation and audit. Repeated submission returns the existing open request without duplicating audit events; the form explicitly says new details were not added and shows the original description in the requester's private history.
- This local intake is disabled in production until a verified contact, named operator, response workflow and account closure/retention operations are approved. This avoids collecting real requests into an unmonitored queue. Do not invent a contact address.
- Request creation is not account closure. The later closure task must verify identity, review holds/obligations, atomically revoke access and shares, queue file deletion, and use category-specific retention handling. It must preserve an auditable status/decision history and a way to confirm outcomes to a person whose account is inactive.

## Alternatives

- Immediate hard delete on form submission: rejected because relational, file, immutable evidence, audit and backup paths are unresolved.
- Email-only intake with a placeholder address: rejected because no operator/contact is verified and requests would be untraceable in the product.
- Put personal-data corrections into assessment score correction: rejected because ADR 0029 forbids assessment score changes while preserving separate privacy rights.
- Accept production requests into an unattended queue: rejected because users could believe a request is being handled when no operator is assigned.

## Consequences

The local development product gains a private request record and queue. No data is deleted, access is revoked, or legal response time promised by this slice. Production remains gated. The next bounded task is an operator workflow and verified contact decision, followed by account closure execution and retention workers under the [retention design](../retention-deletion-design.md). This decision extends ADR 0029 without changing its retention schedule.

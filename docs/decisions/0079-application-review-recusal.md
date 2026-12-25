# ADR 0079 · Let administrators step aside from an application

Accepted for local synthetic use on 2026-12-25 (Asia/Calcutta). Implements the application-review conflict rule in [ADR 0029](0029-recommended-pilot-data-policies.md). Previously only self-review was blocked.

## Decision

- An administrator can record a private reason and step aside from one interviewer application. The server then refuses any approval, rejection or later revocation from that administrator for that application.
- Stepping aside is final for that administrator. Any other active administrator who has not stepped aside can decide.
- Recusal and decision lock the same rows, so the outcome follows whichever commits first. Repeated submissions keep one record and one audit event.
- Administrators see who stepped aside, not why. The reason stays in `ApplicationRecusal` and is left out of the audit detail. Applicants and employers see neither.
- The applicant's own administrator account also sees that another administrator must decide, instead of a form the server would refuse.

## Alternatives

- Reuse `InterviewConflict`: it belongs to a session and needs an administrator to resolve it.
- Allow an administrator to undo a recusal: this would let the conflicted person clear their own conflict.
- Assign each application to a named reviewer: unnecessary while any other administrator can decide.

## Consequences

With a single administrator, a recused application waits until a second one is provisioned. A decision made before stepping aside stands until another administrator changes it. The rule depends on administrators declaring conflicts. The table adds a restrictive user reference to the [retention inventory](../retention-inventory.md).

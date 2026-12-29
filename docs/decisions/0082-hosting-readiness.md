# ADR 0082 · Hosting readiness and account closure

Accepted on 2026-12-25 (Asia/Calcutta). The owner asked for the launch fixes and hosting setup. This does not authorize a deployment or real-candidate use. Extends [ADR 0031](0031-privacy-request-intake.md) and implements closure under [ADR 0029](0029-recommended-pilot-data-policies.md).

## Decision

- **Public address:** production compares write origins with `APP_ORIGIN`. Behind a TLS proxy the server saw only its internal address, so it refused every quiz save. Clerk accepts session tokens only from the same address.
- **First quiz:** administrators can create a quiz with its first draft. Previously only the demo seed could.
- **Résumés:** production needs an absolute `RESUME_STORAGE_DIR` and refuses uploads without one.
- **Privacy requests:** production intake opens only when `PRIVACY_CONTACT_EMAIL` is set. Another administrator answers or declines each request.
- **Account closure:** an administrator closes the account behind an open closure or erasure request after typing its email. One transaction removes access, sharing, bookings, profile, practice, contact details and identity bindings. The résumé file is queued in the same transaction and retried hourly. Administrators cannot be closed this way.
- **Hosting:** a container with one instance and a persistent disk, a Render Blueprint with automatic deployment off, and `/api/health`. CI builds the image, migrates an empty database and checks the running container.

Render is a provisional default. The container has no Render dependency.

## Alternatives

- Trust forwarded host headers: a misconfigured proxy would let a caller choose the accepted origin.
- Serverless hosting: the hourly cleanup and résumé files need a long-running server and a disk.
- Object storage: supports several instances but adds a provider and credentials. Revisit before running more than one instance.
- Hard-delete the user row: finished evaluations and audit records reference it and are protected by triggers.

## Consequences

Closed accounts keep finished quiz and interview records without a name. They can still be linked to one another by internal ID, so this is not full erasure. Scheduled deletion at the ADR 0029 ages remains open. See [the go-live guide](../go-live.md) for the remaining gates.

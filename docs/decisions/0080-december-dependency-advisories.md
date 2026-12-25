# ADR 0080 · Patch transitive cross-spawn, mysql2 and minimatch advisories

Accepted on 2026-12-25 (Asia/Calcutta). Same approach as [ADR 0027](0027-patched-prisma-effect-advisory.md).

## Decision

A repeat audit on 2026-12-25 reported one critical, three high and one low advisory. Add scoped pnpm overrides to patched releases and leave direct dependencies unchanged.

| Package | Reached through | From | To | Advisories |
| --- | --- | --- | --- | --- |
| cross-spawn | eslint, foreground-child (Prisma CLI) | 7.0.6 | 7.1.1 | [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m), [GHSA-m6qr-m48x-3xhh](https://github.com/advisories/GHSA-m6qr-m48x-3xhh), [GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f) |
| mysql2 | Prisma CLI | 3.24.4 | 3.25.0 | [GHSA-f763-mv98-7rv9](https://github.com/advisories/GHSA-f763-mv98-7rv9) |
| minimatch | eslint tooling | 11.0.9 | 11.0.10 | [GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w) |

## Alternatives

- Wait for upstream releases: patched versions already exist.
- Upgrade Prisma to 8: a major version that needs its own review.

## Consequences

The full `pnpm audit` reported no known vulnerabilities after the change. Linkus uses PostgreSQL and does not call mysql2. Remove each override when its parent requires a patched version, and repeat the audit before any release.

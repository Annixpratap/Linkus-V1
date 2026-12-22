# ADR 0027: Override Prisma's vulnerable Effect dependency

- Status: Accepted as a temporary dependency-resolution override
- Date: 2026-11-27 (Asia/Calcutta)
- Owner: Project owner

## Context

The locked production dependency audit reported a high-severity ReDoS advisory for `effect@3.20.0`, reached through `@prisma/client → prisma → @prisma/config`. Prisma 7.10.1's published `@prisma/config` manifest pins that version exactly. The upstream advisory marks versions through 3.22.0 affected and 3.22.1 patched. The installed Next.js, React, and Auth.js versions were also checked against their upstream advisories; they are at or above the cited patched releases. Auth.js remains a beta dependency and is still a production-readiness limitation.

## Decision

Add a pnpm override scoped to `@prisma/config@7.10.1>effect`, pinned exactly to `3.22.1`, in `pnpm-workspace.yaml`. Keep Prisma itself at 7.10.1 and retain the resolved dependency in `pnpm-lock.yaml`. This limits the override to the Prisma config version currently in use. Recheck and remove the override when Prisma updates its pinned `effect` dependency.

## Alternatives

- Leave the vulnerable version until Prisma publishes an update: rejected because the package audit reports a high-severity issue and a patched release exists.
- Upgrade every dependency or switch Prisma releases: rejected because no evidence requires broad dependency churn and the current ORM version is used by the existing schema, adapter, and migrations.
- Override `effect` globally: rejected in favor of limiting the change to the affected Prisma config package.

## Consequences

- The local install and clean CI installs resolve `effect@3.22.1` for Prisma config.
- `pnpm audit --prod` and full `pnpm audit` report no known vulnerabilities after the override.
- The override is temporary; future Prisma upgrades must verify their supported `effect` version and remove or revise this rule.
- Dependency versions not implicated by current advisories remain pinned; this is not a blanket upgrade or a production security certification.

## Evidence and references

- Package audit: high ReDoS advisory in `effect@3.20.0`; rerun after override reports no known vulnerabilities.
- Upstream advisory and patched version: [GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw).
- Upstream fixed release: [Effect 3.22.1](https://github.com/Effect-TS/effect/releases/tag/effect@3.22.1).
- Related framework checks: Next.js advisories list [published by Vercel](https://github.com/vercel/next.js/security/advisories), React's [RSC advisory](https://github.com/advisories/GHSA-xqc2-xf4c-x3h3), and Auth.js's [configuration fail-open advisory](https://github.com/nextauthjs/next-auth/security/advisories/GHSA-8fpg-xm3f-6cx3).
- Override format is supported by [pnpm 10 settings](https://pnpm.io/10.x/settings#overrides).

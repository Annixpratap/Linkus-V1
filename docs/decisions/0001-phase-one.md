# ADR 0001: Phase 1 architecture

Date: 2026-11-24 (Asia/Calcutta)
Status: Accepted for local implementation

## Decision and reasons

Use a Next.js App Router / React / TypeScript modular monolith, Tailwind CSS, PostgreSQL and Prisma 7 with its PostgreSQL driver adapter. One application keeps authorization and transactional submission easy to inspect. Feature services own persistence; pages render explicit DTOs. Pin dependencies and commit the pnpm lockfile.

Auth.js v5 is still a beta release; pin beta.32, whose peer dependencies explicitly include Next.js 16. This is a documented local-pilot compromise, not a claim that every dependency is stable. Auth.js handles signed sessions and CSRF. Demo credentials work only outside production and require an explicit flag. GitHub OAuth is the production-capable provider; identities must be provisioned by trusted operators. Roles and membership are loaded from PostgreSQL on every request, never trusted from a JWT.

Modules: identity/organizations; catalog; assessments/scoring; results/sharing; professional verification; administration/audit. Scheduling, expert scoring, AI practice, workers, caches and deployment remain later-phase work.

Serialize attempt mutations with a PostgreSQL row lock; use database time for expiry, a unique candidate/version attempt and unique result/attempt. Published content is immutable. Return explicit employer DTOs and query live grants/membership on every request. Use no shared caching for private pages.

Use Docker Compose PostgreSQL as the standard setup. This workstation has no Docker; a development-only embedded PostgreSQL binary is an optional equivalent local runtime, not a different database engine. Store its data under ignored `.local/`. Vitest verifies domain and database behavior; Playwright verifies actual browser workflows.

## Alternatives and consequences

- Microservices: rejected until workload measurements justify distributed complexity.
- SQLite or browser storage: rejected because PostgreSQL locking and constraints must be tested on PostgreSQL.
- Hand-written authentication: rejected; use an established library even though the selected App Router integration is beta.
- Public deployment: deferred as requested. GitHub remote is `https://github.com/Annixpratap/Linkus-V1.git`; preserve existing history.
- `HN.md/` is interpreted as the requested handover/context folder. ADRs are the canonical decision history; the handover links to them rather than duplicating rationales.

## Publication and pilot boundaries

Synthetic questions demonstrate software behavior, not validated hiring predictive power. Recruiters make hiring decisions. Before a public pilot: review question validity, production identity provisioning, retention, accommodations, correction handling, reviewer calibration, retake/expiry and conflict rules. Do not claim compliance or job readiness from a quiz score.

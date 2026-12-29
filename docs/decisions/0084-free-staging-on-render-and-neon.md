# ADR 0084 · Free staging on Render and Neon

Accepted on 2026-12-29 (Asia/Calcutta). The owner asked to host Linkus on Render's free plan with a free Neon database, set up from the command line. Adjusts [ADR 0082](0082-hosting-readiness.md), whose paid Blueprint in `render.yaml` stays the recommended setup for real use.

## Decision

- Database: Neon project `linkus` in `aws-ap-southeast-1` (Singapore), PostgreSQL 18, created with `neonctl`. Migrations were applied with `prisma migrate deploy`.
- Web service: Render free web service in Singapore, Docker runtime from this repository, created with the Render CLI. Health check `/api/health`.
- The free plan has no pre-deploy step, so the container runs pending migrations at start when `MIGRATE_ON_START=true` (`scripts/start-container.sh`).
- The free plan has no persistent disk. Résumés go to `/data/resumes` inside the container and are lost on every restart, redeploy or idle spin-down.
- Sign-in is a Clerk application with test keys, invitation-only, as in ADR 0082.

## Alternatives

- Paid Render Blueprint with Render Postgres and a disk: the owner chose free hosting.
- Demo sign-in on the hosted site: rejected by the owner in favour of Clerk.

## Consequences

This is a staging site for synthetic data only. Free services sleep after about 15 minutes idle and take up to a minute to wake. Neon's free plan has storage and compute limits and no point-in-time recovery beyond its free window. Résumé uploads do not survive restarts. Real-candidate use still needs the paid setup, the owner items in [going live](../go-live.md) and owner approval.

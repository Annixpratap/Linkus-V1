# Project handover

Updated: 2026-11-24 (Asia/Calcutta)

Source: [product prompt](../interview-platform-codex-prompt.md).
Decisions: [architecture](../docs/decisions/0001-phase-one.md), [local verification and tooling](../docs/decisions/0002-development-verification.md).
Review: [prompt verification](../docs/prompt-review.md).

Phase 1 implemented and locally verified. Workspace initially contained only the prompt. Node 24 and Git were available; Docker and global pnpm were absent. Dependencies were installed through pinned pnpm using npm's runner. Use `.cmd` commands in PowerShell when script policy blocks `.ps1` shims. PostgreSQL 17.12 ran as a project-local Windows process; WSL and administrator changes were unnecessary. Remote: https://github.com/Annixpratap/Linkus-V1.git (initially empty). No AI co-author attribution.

## Implemented source

- Next.js candidate, professional, employer and admin pages; responsive styles and form labels.
- Auth.js sessions with explicitly gated local demo identities and optional provisioned GitHub OAuth.
- Prisma schema, non-destructive synthetic seed, committed initial migration including SQL invariant triggers, successfully applied to three local databases.
- Atomic, locked attempt operations; saved answers; server-clock expiry; pure scoring; result DTO and live organization grant checks.
- Interviewer applications and decisions, domain/syllabus editing, assessment draft editing/publication, result review, membership provisioning/revocation and audits.
- Vitest unit/integration tests, Playwright browser tests, and GitHub CI workflow.

## Verification results

All commands below passed on 2026-11-24:

- `prisma validate`, `prisma generate`, `prisma migrate deploy`, and `tsx prisma/seed.ts`.
- `npm.cmd run lint` and `npm.cmd run typecheck`.
- `npm.cmd test`: 10 tests passed in two files. Covers 70% scoring, invalid scoring configuration, answer-key exclusion, resume, concurrent duplicate submission, expiry, wrong options, ownership/organization isolation, grant and membership revocation, published snapshot immutability, and interviewer authorization/audits.
- `npm.cmd run build`: successful production build with all application routes.
- `npm.cmd run test:e2e`: four Chromium tests passed. Candidate quiz/refresh/result/sharing/isolation/revocation; professional/admin approval; draft edit and publication; desktop/mobile layout and cross-origin rejection.
- Production HTTP check: no credentials provider or demo account buttons when running `next start`, even with `DEMO_AUTH=true` in the environment.
- Desktop (1440px) and mobile (390px) screenshots inspected; no horizontal page overflow at the tested mobile size.
- Local secret and PostgreSQL files confirmed ignored by Git.

Browser testing found and fixed delayed radio selection feedback and ambiguous label matching. Test synchronization was corrected to wait for persisted admin decisions and completed-attempt redirects. Expiry retrieval retries after temporary disconnection. Prisma's adapter emits a pg 8 concurrency deprecation warning; checks pass, and pg 9 must not be adopted without revalidation.

## Data and environment

`linkus` is the normal seeded demo database. `linkus_test` and `linkus_e2e` contain isolated synthetic verification records. Test scripts never reset the normal demo database. Browser tests manage their own port 3100 server. Local credentials are development-only; `.env` has a generated secret and is ignored. Migrations are committed; database files and browser traces are not.

## Boundaries and next work

- No deployment is authorized or performed. GitHub CI's remote outcome must be distinguished from the local checks above.
- Production OAuth configuration and real identity provisioning have not been exercised against a live provider. Auth.js v5 and the local embedded database wrapper are explicitly pinned prereleases.
- Expired attempts finalize on the next request or candidate dashboard visit, not through a background scheduler.
- Catalog/provisioning selectors have pilot-size bounds; transactional and result/audit list views are paginated. Admin validation currently uses native form constraints plus a generic server error boundary; richer inline errors are a follow-up improvement.
- Before a public pilot: question review, assessment validity, accommodations, correction requests, retention and reviewer/retake/expiry/conflict rules need product decisions. Do not claim job-readiness certification or compliance.
- Scheduling, human rubric scoring, AI practice, employer shortlists and deployment remain outside Phase 1.

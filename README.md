# Linkus

Phase 1 of a skills assessment and hiring-evidence platform. Candidates study and take a versioned ML quiz; professionals apply for domain approval; administrators review content and access; employers see only individually shared results.

Phase 1 is implemented for local development with synthetic data. Verification results and remaining production limitations are recorded in [the handover](HN.md/context.md). This is not a validated public hiring assessment or a deployed service.

## Project records

- [Original specification](interview-platform-codex-prompt.md)
- [Prompt verification and qualifications](docs/prompt-review.md)
- [Architecture decisions](docs/decisions/0001-phase-one.md)
- [Agent working instructions](AGENTS.md)
- [Current context and verification status](HN.md/context.md)

## Stack

Next.js 16, React 19, TypeScript, Tailwind, Auth.js v5 beta, PostgreSQL 17 and Prisma 7. Feature services separate authorization and persistence from UI. Auth.js handles sessions; server services load current account permissions. Published content is immutable; attempt operations serialize on a PostgreSQL row lock.

Auth.js v5 and the optional embedded-PostgreSQL wrapper are prereleases. This is recorded explicitly in the architecture decision. Neither is a claim of production readiness.

## Local setup

Requirements: Node 24.11+ (24.x), pnpm 10.32.1, and PostgreSQL 17 through Docker Compose or a local installation. Windows PowerShell may require `npm.cmd` / `pnpm.cmd` because of execution policy.

If pnpm is not installed, use its pinned runner without a global install:

```sh
npm exec --yes --package=pnpm@10.32.1 -- pnpm install --frozen-lockfile
```

Fresh-checkout workflow (skip the first command if the pinned runner already installed dependencies):

```sh
pnpm install --frozen-lockfile
# Copy .env.example to .env and replace AUTH_SECRET with a random local secret.
docker compose up -d
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

All `pnpm <script>` commands also work as `npm run <script>` after installation. In Windows PowerShell use `npm.cmd run <script>` if script execution policy blocks `npm.ps1`.

Alternative to Docker: run `npm run db:local` in a separate terminal. The included embedded PostgreSQL development package binds only to loopback and stores data in ignored `.local/postgres/`. Do not run Docker and the embedded server on the same port. This route was used for local verification on Windows without administrator changes.

The initial migration includes foreign keys, uniqueness and check constraints, published-content immutability triggers, and answer/version validation. Use `db:migrate`; do not replace migrations with `db push`. Future changes require new migrations.

Open `http://localhost:3000`. Demo sign-in requires `DEMO_AUTH=true` and is disabled when `NODE_ENV=production`, even if the flag is present. Seed data is non-destructive and idempotent; rerunning it does not reset official attempts or restore revoked memberships.

## Demo walkthrough

| Identity                         | Route           | Purpose                                             |
| -------------------------------- | --------------- | --------------------------------------------------- |
| `candidate@demo.local` (Maya)    | `/candidate`    | Study, complete quiz, view and share result         |
| `other@demo.local` (Noah)        | `/candidate`    | Check other-candidate isolation                     |
| `professional@demo.local` (Alex) | `/professional` | Submit experience and view approval                 |
| `admin@demo.local` (Sam)         | `/admin`        | Review applications, topics, drafts and memberships |
| `employer@northstar.local`       | `/employer`     | View results shared with Northstar Labs             |
| `employer@orbit.local`           | `/employer`     | Verify unrelated-organization isolation             |

1. At `/login`, choose Maya. Open Machine Learning Essentials and select the first option on questions 1–7 and the second option on 8–10. The synthetic seed intentionally uses predictable keys; this is not a production question bank.
2. Refresh before submitting to verify saved answers. Submit once; expected score is 70% with topic counts.
3. Share the result with Northstar Labs. Use a separate browser session for Northstar and open the result URL.
4. Orbit and Noah should receive the same unavailable page for that URL. Revoke the grant as Maya; Northstar’s next server request should fail.
5. Apply as Alex, review as Sam, and return to Alex’s status page. Pending applications confer no interviewing permission.
6. In admin, import a ten-question JSON array matching `prisma/demo-questions.ts`, edit the draft, then publish. Existing attempts stay on their original version.

Automated browser coverage follows these routes. See the handover for the last verified results.

## Verification commands

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

The test commands require `.env` and a local PostgreSQL server whose development user can create databases. They create/migrate/seed `linkus_test` and `linkus_e2e` automatically and preserve the normal `linkus` demo database. Tests retain synthetic audit/immutable assessment records; no destructive reset runs. Browser verification starts and stops its own server on port 3100. Production build and demo browser tests are separate: production deliberately disables demo login. GitHub Actions runs the same checks against PostgreSQL 17.

## Permission and lifecycle notes

- Employers receive an explicit result DTO: agreed name, domain, level, type, date, version, score and topic breakdown. No raw answers, keys or professional references.
- Ownership, organization status and active membership are checked on the server. Revocation prevents new server responses; it cannot erase information already viewed or copied.
- Expired attempts finalize on the next attempt request or candidate dashboard visit. No worker guarantees finalization at the exact deadline while the user is absent.
- One official attempt per candidate/version. No retakes or correction workflow are shipped in this slice.
- Admin can provision employer memberships. Production OAuth requires real provisioned identities, provider configuration and a review before hosting. Demo identities cannot use production OAuth.
- Use a least-privilege database role in a hosted environment. Database-owner bypass, malicious operators and copied exports are outside application permission guarantees.
- List pages paginate attempts, employer evidence, admin reviews and audit history; catalog and provisioning selectors have deliberate pilot bounds (50 domains / 100 organizations or memberships).
- Prisma's current PostgreSQL adapter emits a `pg` query-concurrency deprecation warning during relational operations. Tests pass with pinned pg 8; review this integration before any pg 9 upgrade.

## Later phases

Phase 2: scheduling, conflict-free booking and human rubric scoring. Phase 3: private text-first AI practice. Phase 4: employer shortlists and measured scaling. Before any public assessment pilot: reviewed questions, retention rules, accommodations, correction requests, reviewer calibration, retake/result-expiry/conflict policies and operational monitoring. Deployment remains the project owner’s decision.

## GitHub

Remote: [Annixpratap/Linkus-V1](https://github.com/Annixpratap/Linkus-V1). Commit source, the original prompt, decision records and context. Never commit `.env`, PostgreSQL data, generated clients, test traces or dependencies. Do not add AI co-author trailers.

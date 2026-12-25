# Working agreement

- Read `AGENT_ROADMAP.md`, `interview-platform-codex-prompt.md`, `docs/decisions/`, and `HN.md/context.md` before changes. Inspect the current diff and preserve existing work.
- Phase 1 pilot/release gates remain active. By explicit owner instruction on 2026-11-26 (ADR 0018), Phase 2 local implementation may proceed in roadmap order using its documented provisional defaults and in parallel with remaining Phase 1 work; this does not close Phase 1 or authorize real-candidate use/deployment. Owner approval is required before real-candidate use. Record significant choices with date, rationale, alternatives, and consequences in `docs/decisions/`.
- Select one bounded roadmap task at a time. Update its status and handover with actual evidence and the next task; a plan or successful build is not proof of production readiness.
- The 2026-12-12 completion request covers local Phase 3 and 4 workflows under ADRs 0042–0044. Read `docs/product-completion.md` for scope. Saved practice (ADR 0074) stays private to its candidate and never enters employer views, leaderboard ranks or interview ratings. Bind recruiter actions to the exact active grant, including on re-sharing.
- Follow the design contract in `AGENT_ROADMAP.md` section 4 (ADR 0081) for all UI work. Consolidate styles at their source; avoid appended override layers, marketing tile grids, decorative gradients and unsupported marketing claims. Inspect rendered responsive layouts and interaction states before claiming UI completion.
- Keep permissions and Prisma access in feature services. Never trust client roles, scores, deadlines, or ownership.
- Real sign-in uses Clerk with email/password, Google, and GitHub under invitation-only onboarding. Bind either the exact Clerk user ID or numeric GitHub provider account ID explicitly in Linkus; never grant roles from Clerk email/metadata, match by email, or auto-reassign an existing identity. Deny conflicting bindings. The Auth.js synthetic demo is development-only. See `docs/github-onboarding.md`.
- Never expose answer keys, raw answers, private interviewer observations, conflict declarations, or verification evidence to employers. Interview-evaluation grants must reference one exact published revision and are never inherited by corrections.
- Preserve published assessment versions. Use transactions and database constraints for retries and concurrency.
- Never edit an applied migration. Add a new migration for later schema/invariant changes; `prisma/invariants.sql` documents the initial custom SQL.
- Use synthetic data only. Do not commit secrets, database files, generated output, or browser traces.
- Run lint, typecheck, unit/integration tests, build, and browser checks as applicable. Report actual results and blockers in `HN.md/context.md`.
- Keep README, roadmap and handover aligned with shipped behavior. Documentation-only work needs content/link checks; do not expand test coverage without a relevant behavioral need. Preserve historical verification dates and distinguish skipped checks from passing checks.
- Communicate in English. Do not add AI/GPT co-author trailers or attribution to commits.
- Keep changes scoped; no deployment, destructive database reset, force push, or later-phase expansion without instruction.


<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

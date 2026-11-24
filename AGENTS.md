# Working agreement

- Read `interview-platform-codex-prompt.md`, `docs/decisions/`, and `HN.md/context.md` before changes.
- Implement Phase 1 only. Record significant choices with date, rationale, alternatives, and consequences in `docs/decisions/`.
- Keep permissions and Prisma access in feature services. Never trust client roles, scores, deadlines, or ownership.
- Never expose answer keys, raw answers, private notes, or verification evidence to employers.
- Preserve published assessment versions. Use transactions and database constraints for retries and concurrency.
- Never edit an applied migration. Add a new migration for later schema/invariant changes; `prisma/invariants.sql` documents the initial custom SQL.
- Use synthetic data only. Do not commit secrets, database files, generated output, or browser traces.
- Run lint, typecheck, unit/integration tests, build, and browser checks as applicable. Report actual results and blockers in `HN.md/context.md`.
- Communicate in English. Do not add AI/GPT co-author trailers or attribution to commits.
- Keep changes scoped; no deployment, destructive database reset, force push, or later-phase expansion without instruction.


<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

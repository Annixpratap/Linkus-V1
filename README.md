# Linkus

Linkus is a technical assessment and interview platform. Candidates build a profile with a résumé and projects, practice by domain, reserve an interview time and review a human-scored evaluation before choosing what to share. Quiz results and interview ratings are separate. A rating is evidence for a hiring conversation.

The core Phase 1 workflows are implemented for local development with synthetic data. Owner design acceptance, real identity provisioning and pilot readiness remain open in [the execution roadmap](AGENT_ROADMAP.md). Verification results and remaining production limitations are recorded in [the handover](HN.md/context.md). This is not a validated public hiring assessment or a deployed service.

The [public homepage](src/app/page.tsx) explains the candidate path. The synthetic demo now supports interview calling, recording and offline transcription under [ADR 0040](docs/decisions/0040-local-webrtc-transcription.md).

The [expanded catalog](docs/decisions/0056-applied-question-sets.md) includes 14 quizzes with 140 distinct questions. Under **Assessments**, each of the seven tracks offers the original quiz and an applied quiz. Each quiz has ten questions and a separate attempt. Under **Practice → Change scenario**, choose between two topics per track. Changing scenarios clears the current conversation.

| Track | New applied quiz | Additional mock interview |
| --- | --- | --- |
| Machine learning | Machine Learning in Practice | Predicting sales at new stores |
| Artificial intelligence | AI Search and Answer Quality | Evaluating unsupported claims |
| Frontend | Frontend Interface Decisions | Repairing an overflowing product grid |
| Backend | Backend Reliability Scenarios | Handling duplicate receipts |
| Java | Java Runtime and Collections | Diagnosing product code comparisons |
| DSA | DSA Worked Problems | Finding a minimum-hop train route |
| DevOps | DevOps Release Diagnostics | Rolling out a column rename |

Signed-in accounts can record personal-data questions, correction/erasure requests, grievances and account-closure requests at `/account/privacy`; administrators answer them and close accounts at `/admin/privacy`. Duplicate open requests of the same type are coalesced. Submitting a request does not itself close an account, delete data or alter assessment scores. Production accepts requests only when `PRIVACY_CONTACT_EMAIL` names a monitored address; see [ADR 0082](docs/decisions/0082-hosting-readiness.md).

The owner confirmed that the public privacy contact and operator are still pending. [The account-closure operations plan](docs/account-closure-operations-plan.md) records the original design, including the retention and backup work that remains. The [bounded accessibility review](docs/accessibility-review-2026-11-28.md) covers local naming and mobile reflow only; it does not clear the pilot accessibility gate.

Candidates can maintain education and project context and upload a private PDF résumé for assigned interviewer preparation. A [blocking conflict](docs/decisions/0051-interview-preparation-conflicts.md) suspends interviewer access to both profile and PDF. The demo stores files in ignored `.local/private-resumes/` for synthetic development. Durable private storage, retention, deletion and backup policies still require review before real use. See [ADR 0026](docs/decisions/0026-candidate-interview-profile.md).

## Project records

- [Execution roadmap and mandatory design standards](AGENT_ROADMAP.md)
- [Original specification](interview-platform-codex-prompt.md)
- [Prompt verification and qualifications](docs/prompt-review.md)
- [Architecture decisions](docs/decisions/0001-phase-one.md)
- [Agent working instructions](AGENTS.md)
- [Current context and verification status](HN.md/context.md)
- [Going live: hosting, first administrator and launch checks](docs/go-live.md)
- [Pre-hosting release, backup, and recovery runbook](docs/operations-release-runbook.md)
- [Interview evidence and transcription plan](docs/interview-evidence-plan.md)

## Stack

Next.js 16, React 19, TypeScript, Tailwind, Clerk for configured real sign-in, Auth.js v5 beta for the local synthetic demo, PostgreSQL 17 and Prisma 7. Feature services separate authorization and persistence from UI. Clerk sessions are mapped to an explicitly invited Clerk user ID or numeric GitHub account ID; server services reload current account permissions and reject conflicting bindings. Published content is immutable; attempt operations serialize on a PostgreSQL row lock.

Auth.js v5 and the optional embedded-PostgreSQL wrapper are prereleases. This is recorded explicitly in the architecture decision. Neither is a claim of production readiness.

## Local setup

Real-account setup: [Clerk invitation-only onboarding](docs/github-onboarding.md). Configure both Clerk keys before build and runtime, invite-only access, email/password, Google and GitHub in Clerk Dashboard. Linkus identities bind to an exact Clerk user ID or numeric GitHub account ID; matching an email alone does not grant a workspace. See [ADR 0034](docs/decisions/0034-clerk-multiple-signin-methods.md). Live provider acceptance is still open.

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

Open `http://localhost:3000`. Demo sign-in requires `DEMO_AUTH=true`, no Clerk keys, and a non-production environment. A partial Clerk key setup cannot fall back to the demo. Seed data is non-destructive and idempotent; rerunning it does not reset official attempts or restore revoked memberships.

## Demo walkthrough

For an eligible scheduled interview, choose **Change interview time** to see open times in the same domain. Interviewers open **Session options** first. Selecting a time leaves the original booking in place until you confirm with **Reschedule**. The current pilot permits one change at least 24 hours before the interview.

Choose **Review quiz** to check the rules and time limit. Cancel or press Escape to leave without using the attempt. **Start quiz** begins the timer, which continues if you leave. **Resume quiz** returns to the same deadline and saved answers. **View result** opens the completed score. Earlier versions remain in the candidate’s attempt history.

If questions are unanswered, **Submit assessment** lets you return to the first skipped question or **Submit anyway**. The timer continues during review. Submitting a fully answered quiz is immediate and final.

The time left and save status stay together at the top as you move through questions. Wait for **Saved** before leaving the page.

If a response is lost, Linkus checks the current answers or result once without repeating the write. If the status stays **Unconfirmed**, reconnect and reload to check which answers were saved. The deadline still applies.

Search the current page of tracks by topic, track name or assessment title. **Reset filters** clears both the track and search text and returns keyboard focus to search.

On the landing page or candidate workspace, press Tab to reveal **Skip to content**, then Enter to move focus to the main content. The next Tab reaches the first action there.

| Identity                         | Route           | Purpose                                             |
| -------------------------------- | --------------- | --------------------------------------------------- |
| `candidate@demo.local` (Maya)    | `/candidate`    | Study, complete quiz, view and share result         |
| `other@demo.local` (Noah)        | `/candidate`    | Check other-candidate isolation                     |
| `professional@demo.local` (Alex) | `/professional` | Submit experience and view approval                 |
| `admin@demo.local` (Sam)         | `/admin`        | Review applications, topics, drafts and memberships |
| `employer@northstar.local`       | `/employer`     | View results shared with Northstar Labs             |
| `employer@orbit.local`           | `/employer`     | Verify unrelated-organization isolation             |

Open quiz reports from the employer workspace. Each link selects one organization's active grant and agreed display name. Re-sharing creates a new link. A legacy link without a grant is ambiguous for recruiters with multiple matching organizations.

Run `npm.cmd run privacy:preview` from the project root for [read-only storage and retention counts](docs/retention-inventory.md#preview-counts). Tests use separate local résumé folders. The preview never schedules or performs deletion.

Run `npm.cmd run privacy:media` for [recording counts](docs/retention-inventory.md#recording-preview) across the local demo and browser tests. It reports incomplete recordings and files awaiting cleanup after 24 hours. This read-only check runs even when the media worker is offline.

The worker [checks recording deadlines separately from storage scans](docs/decisions/0061-worker-storage-isolation.md). If a folder is temporarily unreadable, the worker skips it and retries discovery. A participant cannot retrieve a recording while the worker cannot verify its storage metadata.

The local worker admits at most 16 rooms. Each room has [independent timer checks and encoding](docs/decisions/0062-independent-room-cutoffs.md). A frame arriving after the session or a participant's connection lease expires is discarded. A recording that times out while saving remains unavailable. The admission limit is a resource bound. It does not establish capacity for 16 simultaneous calls on this laptop.

In the admin workspace, open **Reviewer calibration** and expand a synthetic case with at least two submitted reviews. [Compare criteria](docs/decisions/0052-calibration-by-criterion.md) shows how many reviewer pairs agreed and the largest point gap per criterion. Calibration never changes a candidate’s score.

1. At `/login`, choose Maya. Open Machine Learning Essentials. Select the first option for questions 1–7 and the second option for 8–10. The synthetic seed uses predictable keys for this walkthrough.
2. Refresh before submitting to verify saved answers. Submit once; expected score is 70% with topic counts.
3. Share the result with Northstar Labs. Use a separate browser session for Northstar and open the result URL.
4. Orbit and Noah should see the same unavailable page for that URL. Revoke the grant as Maya. Northstar’s next request should fail.
5. Apply as Alex, review as Sam, and return to Alex’s status page. Pending applications grant no interviewing permission. An administrator who knows the applicant can choose **I have a conflict of interest** to [step aside for good](docs/decisions/0079-application-review-recusal.md). The demo has one administrator, so stepping aside there leaves the application undecided.
6. In admin, import a ten-question JSON array matching `prisma/demo-questions.ts`, edit the draft, then publish. Existing attempts stay on their original version.

Automated browser coverage follows these routes. See the handover for the last verified results.

## Verification commands

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm audit
pnpm exec playwright install chromium
pnpm test:e2e
```

The test commands require `.env` and a local PostgreSQL server whose development user can create databases. They create/migrate/seed `linkus_test` and `linkus_e2e` automatically and preserve the normal `linkus` demo database. Tests retain synthetic audit/immutable assessment records; no destructive reset runs. Browser verification starts and stops its [own loopback server](docs/decisions/0054-browser-test-isolation.md) on port 3100. The demo on port 3000 can stay open. Run browser tests through the package script so they use isolated credentials and storage. On Windows, open the project with an uppercase drive letter (`D:\Linkus`). From a lowercase `d:` path the production build can load React twice and fail on `/_global-error` with `useContext`. Production build and demo browser tests are separate: production deliberately disables demo login. GitHub Actions runs the same checks against PostgreSQL 17.

## Permission and lifecycle notes

The [retention inventory](docs/retention-inventory.md) lists local file dependencies, notification fields, employer projections and every direct user reference. Run `npm.cmd run privacy:inventory -- --check` against the isolated test schema after migrations.

- Employers receive an explicit result DTO: agreed name, domain, level, type, date, version, score and topic breakdown. No raw answers, keys or professional references.
- Ownership, organization status and active membership are checked on the server. Revocation prevents new server responses; it cannot erase information already viewed or copied.
- Expired attempts finalize on the next attempt request or candidate dashboard visit. No worker guarantees finalization at the exact deadline while the user is absent.
- One official attempt per candidate/version. No retakes or correction workflow are shipped in this slice.
- Admin can provision employer memberships. Real sign-in requires configured Clerk methods, provisioned Linkus identities, and live acceptance before hosting. Demo identities cannot use real sign-in.
- Use a least-privilege database role in a hosted environment. Database-owner bypass, malicious operators and copied exports are outside application permission guarantees.
- List pages paginate attempts, employer evidence, admin reviews, audit history, memberships, domain catalogs and result-sharing organizations. Candidate filters are kept in the URL; track search applies to the currently displayed catalog page.
- Prisma's current PostgreSQL adapter emits a `pg` query-concurrency deprecation warning during relational operations. Tests pass with pinned pg 8; review this integration before any pg 9 upgrade.

## Later phases

Next: after the verified privacy contact, operator, identity and storage decisions, implement operator response and account closure in reviewed slices, then the approved retention schedule. The [retention/deletion design](docs/retention-deletion-design.md) maps the current database, private résumé files, immutable interview evidence, notification payloads and backup constraints. Six-month assessment sharing expiry is implemented locally: employer access ends at expiry while candidates keep historical access; see [ADR 0029](docs/decisions/0029-recommended-pilot-data-policies.md). P1-05 local provisioning and production demo guarding have evidence; the owner explicitly deferred live OAuth acceptance for local-only development in [ADR 0013](docs/decisions/0013-local-identity-acceptance-and-employer-access.md). P1-07 includes a bounded attempt API body limit, baseline browser security headers, minimal save/submit outcome and latency logging, safe exception-class logging, CI action pins, and a patched Prisma transitive dependency override; repeat full and production dependency audits before release. A provider-neutral release/backup/recovery guide is prepared in [the runbook](docs/operations-release-runbook.md); hosted aggregation, origin/TLS policy, remote CI, provider-specific recovery evidence, named operators, and other operational checks remain open. Real OAuth acceptance and owner design acceptance remain open. Phase 2 local slices P2-01 through P2-07 are implemented; candidate interview profile and résumé is local-only in [ADR 0026](docs/decisions/0026-candidate-interview-profile.md), and the temporary Prisma dependency override is documented in [ADR 0027](docs/decisions/0027-patched-prisma-effect-advisory.md). Meeting hosts and outbound notifications remain unconfigured; see [interview delivery setup](docs/interview-delivery.md). Phase 1, Phase 2 exit, pilot and deployment gates remain open.

See the [product audit and local recovery rehearsal](docs/product-completion.md) for the original prompt, local workflows and remaining gates.

### Try the new workflows

1. Sign in as Maya. Open `/candidate/practice`, choose a track, answer three prompts and follow the syllabus link. Practice has no effect on official results or leaderboard rank. Each finished three-turn session is [saved privately](docs/decisions/0074-saved-private-practice.md) with a practice rating, the number of study points the answers mention. It does not check correctness. Only the candidate sees **Your practice history**; sessions can be deleted and expire after 90 days. The server [removes expired sessions hourly](docs/decisions/0078-practice-retention-sweep.md). The default coach selects follow-ups by term overlap.
2. As Alex, open `/professional` (tabs: Next up, Evaluations, Availability, Domains) for booking and completion totals. Both participants can download a private calendar reminder for a scheduled interview. Update local calendars manually after changes.
3. Maya shares a published result with Northstar. In a separate browser context Northstar opens `/employer`, chooses **Shared with you**, filters by report type, adds the report to the shortlist and requests contact. Maya can accept, decline or withdraw on `/candidate`, which shows one next step. Interviews and feedback live on `/candidate/interviews`, quizzes on `/candidate/quizzes`. This only shares an interest status with that organization. Revoking and granting again clears the saved entry.
4. Sam opens `/admin/metrics` for completion, first-result time, calibration agreement and timed shortlist measurements. Historical local clocks may differ. See [ADR 0042](docs/decisions/0042-local-product-completion.md).

### Optional language model

For offline semantic practice on the local demo, run `npm.cmd run practice:setup` and `npm.cmd run practice:check` with Python 3.12. Set `LINKUS_PRACTICE_MODEL=local-minilm` in your local environment before starting Next. The first setup downloads about 23 MB of pinned model assets and installs dependencies if the media runtime is missing. See [ADR 0047](docs/decisions/0047-local-semantic-practice.md). This mode uses authored study tips and a local model to recognize related ideas. It never assigns a grade; the saved practice rating always uses the term check.

Leave `LINKUS_PRACTICE_MODEL` empty for offline practice. To use an existing trusted loopback chat server, set the variable to its local model name and restart Next. The fixed endpoint is `http://127.0.0.1:8080/v1/chat/completions`. It must support JSON object responses with string fields `observation` and `next` within four seconds. Use synthetic content only. Review the model server’s retention settings. See [practice limits](docs/decisions/0043-private-practice.md).

## GitHub

Remote: [Annixpratap/Linkus-V1](https://github.com/Annixpratap/Linkus-V1). Commit source, the original prompt, decision records and context. Never commit `.env`, PostgreSQL data, generated clients, test traces or dependencies. Do not add AI co-author trailers.

### Candidate ratings

Open a quiz under **Your results & attempts** to see which organizations have permission. Use **More attempts** for older results. You can withdraw an existing permission even if the organization is inactive or the six-month sharing window has closed. A form left open before you withdrew and shared again cannot cancel the new permission. See [ADR 0065](docs/decisions/0065-quiz-grant-revocation.md).

In **Interview feedback → Interview sharing permissions**, candidates can [revoke a specific permission](docs/decisions/0064-interview-grant-revocation.md) even when its report is unavailable. Revoking from an old tab cannot withdraw a later permission granted to the same organization.

The homepage follows a sample project through four interactive stages. Quiz owners see a performance band and a topic to review. Project interviews use a separate rubric. Admins can edit the suggested criteria before publishing a new version. See [the rating guide](docs/decisions/0041-candidate-design-and-ratings.md) for provisional thresholds, weights and examples.

During [evaluation review](docs/decisions/0063-evaluation-evidence-review.md), interviewers and administrators can compare all five levels of each criterion. The publication view identifies missing observations and compares corrections with the exact prior revision. A candidate sees published observations. Employer reports omit them. The correction reason stays with administrators. Publishing a correction ends employer access to the previous revision.

### Local interview room and transcription

Use synthetic media and demo accounts only. Python 3.12 was tested on Windows. Run `npm.cmd run media:setup` once to install project-local packages and the verified Whisper tiny files. Run `npm.cmd run media:start` alongside PostgreSQL and the development app. The worker listens on 127.0.0.1 port 8789.

1. Book a slot with an approved interviewer. Sign in with separate browser profiles. Both participants can open **Recording preferences** from their schedules. A decline disables capture for this interview.
2. During the scheduled window the assigned interviewer starts the interview. Both participants open **Open interview room** and join. The room requires camera and microphone permission. Recording begins once both peers connect and agree. Leaving or withdrawing ends recording for this session.
3. Reopen the room to review each participant's video with audio and the timestamped transcript. Completed sessions appear under **Recent interview recordings**. Local files expire after 24 hours and cleanup requires a running worker. Data stays in ignored `.local` storage. Use only synthetic data on this trusted host. The candidate can propose a wording change on a line. Alex can accept or decline when assigned and approved. The original and review remain visible together until file expiry.

The [practice check](docs/decisions/0053-practice-turn-coverage.md) includes fourteen three-turn conversations. Earlier answers help avoid duplicate questions. A weak semantic match receives neutral guidance. The coach [asks for clarification](docs/decisions/0059-practice-clarification.md) on copied questions, lists of topic terms and some directly opposing statements. Each answer is limited to 10–780 characters.

For a [project rehearsal](docs/decisions/0055-private-project-rehearsal.md), open **Practice → Rehearse a project** or follow the link from your profile. Choose a saved project or the fictional bookstore example. Write about ownership, decisions, testing and impact, then compare your drafts with the sample rubric. You can revise an answer or discard all four. Drafts stay in the page, disappear on refresh and never use the model, reply allowance or candidate rating.

If a participant disconnects, [recording ends for the session](docs/decisions/0057-interrupted-capture.md). The room shows the observed reason, UTC capture window and time remaining in the scheduled slot. These times cannot establish how much speech was missed. Both participants can replay the finalized segment. They can rejoin the call during the allowed window without restarting capture.

The [transcript reports coverage for each speaker](docs/decisions/0058-transcript-coverage.md). If one feed fails twice, the other speaker's completed lines remain available for review. A message distinguishes processing failure from audio where the model detected no words. Check the recording before relying on the text. Transcript corrections do not change ratings.

Northstar's leaderboard also shows three seeded synthetic candidates (Priya Raman, Jordan Lee, Sofia Alvarez) so the recruiter view is populated on a fresh seed. Opening a leaderboard profile starts the time-to-shortlist measure; see [ADR 0075](docs/decisions/0075-friction-reduction-pass.md).

When listing a reviewed interview for selected companies, the candidate can [publish the full transcript](docs/decisions/0073-published-interview-transcripts.md). It is available once every suggested correction has been reviewed and before the files expire. Those companies then read both sides of the conversation on their leaderboard. Removing the listing removes the copy.

For repeatable dummy calls, keep PostgreSQL and the media worker running and run `.\scripts\test-media.ps1` in Windows PowerShell. It generates a spoken fixture and uses fake Chromium devices with the isolated browser database. The default browser suite skips these opt-in checks. Run `python -B scripts/check-media-recovery.py` to rehearse missed renewals, finalization and expiry in a temporary folder.

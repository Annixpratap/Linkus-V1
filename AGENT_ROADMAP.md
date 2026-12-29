# Linkus — execution roadmap and product standards

Updated: 2026-12-25 (Asia/Calcutta)
Owner: project owner; implementation agents maintain evidence and task status.
Current work: [local product completion](docs/product-completion.md) in phase order under ADR 0042. Phase 1 exit, real-candidate pilot and deployment gates remain open.

## 1. Start here

This is the execution plan for future agents. It is not evidence that tasks are complete. Read it alongside `AGENTS.md`, `interview-platform-codex-prompt.md`, `docs/decisions/`, and `HN.md/context.md`. Read applicable local Next.js documentation before changing framework code.

User instructions take precedence. Within project records, this roadmap sets current priorities; ADRs explain decisions; the handover records actual outcomes. When a decision changes, add a dated ADR identifying what it supersedes. Do not silently rewrite history or use an old ADR to override newer user design instructions.

### Next task for the next agent

2026-12-29 Free staging at the owner's request ([ADR 0084](docs/decisions/0084-free-staging-on-render-and-neon.md)): https://linkus-a1ee.onrender.com on Render's free plan with Neon and a Clerk development instance. Health check returns ok; both GitHub Actions jobs passed on 045453e. Fixed a concurrent quiz-start race that failed CI. Next: make the owner the first administrator, restrict Clerk sign-ups to invitations, then sign in end to end on the hosted site. Synthetic data only; real-candidate use still needs the paid setup and owner approval.

2026-12-29 UX [simpler workspaces](docs/decisions/0083-simpler-workspaces.md) at the owner's request ("too much information on the screen", "the flow and looks both are bad"). Candidate home now shows one next step; interviews and quizzes have their own pages; the interviewer and employer workspaces use tabs; less used links moved to an account menu. Built with two parallel agents on the interviewer and employer files. Lint, typecheck, production build and 49/49 unit and integration tests passed. Browser suite: 18 passed and 2 skipped (interview room, needs the media worker), run twice after the change. Screenshots inspected at 390 and 1440px for every candidate, employer and interviewer route; 768px and 200% zoom were not checked. Next: owner visual acceptance of the simpler flow, then hosting per [going live](docs/go-live.md) (confirm the CI image job first).

2026-12-25 P1-06 and P1-07 [hosting readiness](docs/decisions/0082-hosting-readiness.md) at the owner's request. Fixed quiz saves being refused behind an HTTPS proxy. Added first-quiz creation, a required persistent résumé folder in production, privacy answers, account closure, a health check, a container, a Render Blueprint and a CI image job. [Going live](docs/go-live.md) lists the owner's steps and the known gaps. Lint, typecheck, production build and 49/49 unit and integration tests passed. The final browser run had 17 passed and 2 skipped (interview room, needs the media worker). A clean install, build, dev-tool removal, migration of an empty database, first administrator and seven hosted checks passed on Windows without Docker. The container image itself has not been built: Docker is not installed here, so the CI image job is its first test. `render.yaml` matches Render's published schema but has not been used. Nothing is deployed. Next: confirm the CI image job, then build deletion by age under ADR 0029 (first deadline 30 days after launch).

2026-12-25 UX and P2 at the owner's request. A new [visual system](docs/decisions/0081-modern-visual-system.md) covers the homepage and all role workspaces. Also added: an hourly [practice retention sweep](docs/decisions/0078-practice-retention-sweep.md), [recusal from interviewer applications](docs/decisions/0079-application-review-recusal.md) and [dependency patches](docs/decisions/0080-december-dependency-advisories.md). Fixed the quiz focus race behind the intermittent publishing test. Lint, typecheck, production build and 45/45 unit and integration tests passed. The final browser run had 16 passed and 2 skipped; the skipped interview room tests need the media worker, so the room has not been checked in the new design. The log had one hydration warning, caused by a test opening disclosures before hydration. Ten routes had no horizontal overflow at 390, 768 and 1440px. 200% zoom was not checked. Production builds on Windows must start from `D:\Linkus` with an uppercase drive letter. Next: owner visual acceptance, then the room tests with the media worker. Clerk live sign-in, the privacy contact, hosting, backups, question review and real-candidate use still need owner decisions.

2026-12-22 P2 [rescheduling controls](docs/decisions/0077-reschedule-picker.md) now share formatted slot choices by domain and mount the form on demand. Next, address the outstanding private-practice retention sweep under ADR 0074. Keep real-candidate data and deployment out of scope.

2026-12-15 P2 [auto-close overdue interviews](docs/decisions/0076-auto-close-overdue-interviews.md) per owner decision: in-progress interviews close as completed one hour after their end and remain evaluable; audited as INTERVIEW_SESSION_AUTO_COMPLETED. Evaluation queue bounded to five. Unit/integration 43/43 including concurrency and evaluation after closure. Browser: 13 passed, 2 skipped, then the two remaining failures passed on rerun (booking test needed a longer wait for a slow re-render; the assessment focus test is the known intermittent one). Next: reduce interviewer page weight (per-session reschedule option lists).

2026-12-15 UX follow-up under [ADR 0075](docs/decisions/0075-friction-reduction-pass.md): removed the pg overlapping-query warning (leaderboard, candidate dashboard, `operateAttempt` read relations sequentially), folded quiz catalog tracks in the overview, added a browser test for the implicit review timer. Unit/integration 42/42, browser 15 passed and 2 skipped with zero pg warnings and zero hydration mismatches, typecheck, lint and production build passed. Next: owner decision on automatically closing interviews left in progress past their end time.

2026-12-15 UX [friction reduction pass](docs/decisions/0075-friction-reduction-pass.md) across candidate, recruiter and interviewer workspaces, built by three parallel agents on disjoint files with shared files kept by the lead. Rendered heights at 1440px: candidate workspace 30,000 to 11,200px, interviewer 55,000 to 7,600px. Unit/integration 42/42, typecheck, lint and production build passed. Browser suite 14 passed, 2 skipped, 1 failure in the assessment publishing test (`toBeFocused` on save failure, untouched code) that passed on two reruns: treat as flaky. Opening a leaderboard profile now starts the review timer; this path has no automated test yet. Next: add a browser check for the implicit timer, collapse quiz catalog tracks by default, investigate the Postgres overlapping-query warning on `/employer`, and decide whether stale IN_PROGRESS sessions should close automatically.

2026-12-14 P3 [saved private practice](docs/decisions/0074-saved-private-practice.md) per owner instruction. Mock interview turns are saved server-side with tamper checks; completion stores a coverage-based practice rating; candidates see and delete their own 90-day history; nothing reaches employers or ranking. The demo seed now resets demo practice budgets, which had been exhausting during repeated same-day browser runs. Fixed `tests/profile-access.test.ts` to import AccessError through the `@/` alias (a relative import loaded a second class instance on Windows). Unit/integration 42/42, typecheck, lint and production build passed. Browser suite: 12 passed, 2 skipped, 2 failed on the first full run (practice clarification locator, now fixed; catalog keyboard, which passed when rerun alone and was not changed). Practice and catalog rerun: 3 passed. No full browser rerun after the fixes. Next, schedule a worker sweep for expired practice and get owner and privacy sign-off on the 90-day default and transcript publication consent wording.

2026-12-14 P4 [published interview transcripts](docs/decisions/0073-published-interview-transcripts.md) per owner vision restatement. Candidates may publish a full, correction-approved transcript onto each per-company listing; revocation clears it. Unit test, full typecheck and lint passed; the full suite had one unrelated failure in `tests/profile-access.test.ts` (AccessError instance identity). No production build or browser rerun. Next, P3 task from the same owner instruction: save AI mock interview transcripts and ratings privately for the candidate, never counted toward leaderboard rank. This reverses the "practice text outside persisted records" rule, so record an ADR, add retention and deletion, and keep it out of every employer query.

2026-12-14 P1-07 [quiz status](docs/decisions/0071-quiz-status.md) verified. Next, handle a lost response when an answer or submission has already committed. Reconcile from the authorized attempt read, avoid replaying writes, and distinguish an unconfirmed change from a confirmed rejection.

2026-12-14 P1-07 [incomplete submission](docs/decisions/0070-incomplete-quiz-submission.md) verified locally. Next, make the deadline and save failures visible during long quizzes on mobile. Inspect the existing timer above the questions and status below all questions. Keep one accessible countdown, avoid obscuring focused options, verify failed saves and do not change server timing.

2026-12-14 P1-07 [pre-start review](docs/decisions/0069-timed-quiz-review.md) verified. Next, help candidates avoid accidental incomplete submissions. Show the remaining question count and provide a direct keyboard path to the first unanswered question. Preserve deliberate partial submission, the original deadline, automatic expiry and immediate submission for complete quizzes.

2026-12-14 P1-07 [version-specific actions](docs/decisions/0068-quiz-actions.md) verified. Next, protect the one timed attempt from accidental activation. Move repeated rules into a concise, accessible pre-start review for new quizzes only. Confirm that cancellation leaves the database unchanged and restores focus, that confirming starts exactly one attempt, and that resume and results remain direct.

2026-12-14 P1-07 [catalog keyboard navigation](docs/decisions/0067-catalog-keyboard.md) verified. Next, present a single accurate action per quiz version for new, in-progress and completed attempts. Distinguish history links by title and version, preserve server enforcement and verify repeat visits.

2026-12-14 P1-07 [keyboard entry](docs/decisions/0066-skip-navigation.md) verified on the landing page and candidate workspace. Next, check forward and reverse keyboard navigation through the track selector, quiz actions and history. Verify focus stays visible below the sticky header and survives filter changes at phone and desktop widths.

2026-12-14 P1 [quiz withdrawal](docs/decisions/0065-quiz-grant-revocation.md) now matches the exact grant. Service checks include a six-month-expired result on page two. Next, continue P1-07 keyboard accessibility. Verify the skip link moves focus past navigation without hiding content under the sticky header on public and signed-in pages at narrow and wide widths.

2026-12-14 P2-06 [interview revocation](docs/decisions/0064-interview-grant-revocation.md) now checks the exact permission and candidate. Next, audit quiz revocation for the same stale-tab and disabled-organization cases. Check whether candidates can withdraw grants outside the first results page without exposing answers or expanding employer access.

2026-12-14 P2-06 [supporting observation review](docs/decisions/0063-evaluation-evidence-review.md) covers initial ratings and corrections. Next, audit candidate revocation of interview sharing. Test a stale form after re-sharing, an inactive organization and a suspended evaluation. Keep revocation tied to the exact grant, preserve access restrictions and avoid exposing conflict details.

2026-12-14 P2-08 [independent room cutoffs](docs/decisions/0062-independent-room-cutoffs.md) verified with synthetic timing faults. Next P2-06 task, audit how interview reviewers see supporting observations before publication. Check whether missing evidence is visible to the reviewer for initial and corrected evaluations. Preserve existing publication authority, rating policy, revision history and employer privacy.

2026-12-14 P2-08 [worker storage isolation](docs/decisions/0061-worker-storage-isolation.md) separates storage discovery from room timers. Next, rehearse two simultaneous synthetic rooms. Check whether waiting for one room lock or encoder flush delays the other room's cutoff. Keep timer work bounded, preserve single-segment consent and verify shutdown does not leave recording subscriptions running.

2026-12-14 P1-06 and P2-08 [recording inventory](docs/decisions/0060-media-retention-preview.md) covers local media independently of database selection. Next, check worker housekeeping under temporary filesystem errors. Verify that one unreadable folder cannot stop lease and deadline enforcement, that recovery and cleanup skip linked directories, and that authorized reads remain bounded by the original expiry. Use isolated fixtures only.

2026-12-14 P3 [practice clarification](docs/decisions/0059-practice-clarification.md) verified on synthetic cases across seven domains. Next P1-06 and P2-08 task, audit the local media retention inventory against the 24-hour worker policy. Make expired files awaiting cleanup and incomplete captures visible in aggregate to a local operator. Keep the check read-only and exclude filenames, content, participant IDs and access tokens.

2026-12-14 P2-08 [speaker coverage](docs/decisions/0058-transcript-coverage.md) distinguishes processing failures from no detected words. Next, audit practice feedback on synthetic incomplete and contradictory answers across the seven domains. Check that the model avoids crediting an answer solely for repeating prompt terms. Keep practice private and separate from ratings.

2026-12-14 P2-08 [interrupted recording](docs/decisions/0057-interrupted-capture.md) preserves a finalized segment and explains the cutoff to both participants. Next, check how transcription handles a missing audio stream or a silent participant. Keep good lines reviewable, disclose incomplete coverage and preserve line identities for corrections.

2026-12-14 [Expanded question sets](docs/decisions/0056-applied-question-sets.md) are available in the local demo. Each track has two quizzes and two private mock interview scenarios. Prior attempts remain tied to their original version. Subject review remains open. Resume the P2-08 interrupted capture audit below.

2026-12-13 P3 [private project rehearsal](docs/decisions/0055-private-project-rehearsal.md) verified. Next, audit P2-08 interrupted capture and candidate playback. Verify whether a connection loss preserves the existing recording and communicates the exact gap to both participants. Keep withdrawal final and require explicit consent for any additional recording.

2026-12-13 [Isolated browser verification](docs/decisions/0054-browser-test-isolation.md) passed alongside the demo. Next P3 slice is a private project rehearsal using the four project rubric prompts, without sending profile material to the model or creating a score.

2026-12-13 P3 [turn-aware practice](docs/decisions/0053-practice-turn-coverage.md) passed 21 synthetic turns across seven tracks. Next, isolate the Playwright server from the demo so local verification can run without interrupting the owner’s session.

2026-12-13 P2 [criterion-level calibration](docs/decisions/0052-calibration-by-criterion.md) verified. Next, expand P3 local practice checks to cover ambiguous answers, irrelevant answers and repeat follow-ups across all seven scenarios. Report observed failures and preserve abstention and private, unscored practice.

2026-12-13 P2-07 [conflict safeguards](docs/decisions/0051-interview-preparation-conflicts.md) passed. Next, inspect P2 calibration reporting for criterion-level disagreement, reviewer privacy and evidence quality with synthetic cases. Preserve human scoring and keep practice and quiz scores separate.

2026-12-13 P1-06 [local preview](docs/decisions/0050-local-retention-preview.md) verified with separate storage for synthetic suites. Next, check P2-07 profile and file access during blocking interview conflicts and missing storage.

2026-12-13 [Grant-specific quiz reports](docs/decisions/0049-quiz-grant-selection.md) verified. Next, isolate synthetic résumé storage and reconcile counts against database references without deleting files.

2026-12-13 P1-06 [read-only inventory](docs/retention-inventory.md) verified. Next, scope recruiter quiz detail to the grant selected in the organization view, then prepare read-only storage reconciliation.

2026-12-13 compact workspace navigation verified under [ADR 0048](docs/decisions/0048-compact-workspace-navigation.md). Next P1-06 slice is a read-only retention inventory under the existing privacy operator boundary.

2026-12-13 P3 local semantic follow-ups passed eight synthetic examples and the three-turn browser flow under [ADR 0047](docs/decisions/0047-local-semantic-practice.md). Next, address the authenticated mobile navigation footprint, then the P1-06 retention inventory.

2026-12-13 P2-08 bounded capture and local recovery checks passed under [ADR 0046](docs/decisions/0046-bounded-local-capture.md). Next, verify local semantic practice with synthetic paraphrases and safe fallback. Independent review remains open.

On 2026-12-13 the [evaluation lineage decision](docs/decisions/0045-evaluation-lineage.md) aligned direct submissions with the interviewer workspace and restricted corrections to the latest revision. The 2026-12-12 local implementation covers the original four phases under [ADRs 0042–0044](docs/product-completion.md). Proceed with independent practice and human rubric calibration on synthetic examples, then review release dependencies with the owner. P2-08 now reports capture windows and interruptions and supports transcript correction review. A session still has one capture segment. See [verification and remaining constraints](HN.md/context.md). Earlier status entries below are historical.

P2-08 progress on 2026-12-12: persisted local consent decisions and unique recording command intents (ADR 0038); 19/19 isolated tests passed. Next bounded task is authenticated consent UI and orchestration preparation. Recording remains disabled; the WebRTC room, media worker, storage and transcription remain unimplemented.

2026-12-12 owner direction: prioritize P2-08 using [the agent spec](docs/interview-transcript-agent-spec.md). Owner selected in-app WebRTC plus transcript, audio and video retention (ADR 0037). The pure consent/capture policy has four passing tests; next implement persisted consent/job orchestration, then configured room/media/storage/transcription integration. No recording is enabled.

2026-12-12: P1-07 timer placement and booking accessible names are implemented (ADR 0036). Mobile/desktop screenshots and keyboard save focus were inspected; the expanded browser suite passed 5/5, including synthetic slot publication and booking. Lint, typecheck and build passed. Follow [the next implementation spec](docs/next-implementation-spec.md) for remaining save-failure, expiry and session-isolation acceptance. The preceding service-suite result was 14/14; these checks do not establish live sign-in, transcription or release readiness.

Owner instruction on 2026-11-26 authorizes Phase 2 engineering alongside remaining Phase 1 work (ADR 0018); this does not close Phase 1, authorize a pilot/deployment, or waive later-phase task order. P2-01 through P2-06 are implemented for local synthetic data and their local evidence has been reconciled; P2-04 provider selection and outbound delivery remain unconfigured and owner-gated. Next: obtain the owner decisions listed in the pilot policy register and interview ADRs before any real-candidate use; Phase 3 and deployment are not authorized by this local engineering work. P1-05 now has local Clerk integration for invitation-only email/password, Google and GitHub sign-in (ADR 0034); live provider acceptance remains required before a real-account pilot. P1-06's policy register and source impact map are prepared but need owner decisions. Five bounded P1-07 slices have evidence (ADRs 0014–0017 and 0019), including pinned CI actions; remote CI and hosting-dependent operations remain open. The refreshed design awaits owner acceptance.

Owner instruction on 2026-11-27 added P2-07 candidate interview profile and résumé as a local engineering slice (ADR 0026). Durable private file storage remains a pilot gate. P1-07 dependency review patched a high-severity transitive Effect advisory with a Prisma-scoped pnpm override (ADR 0027); full and production package audits were clean on that revision. A provider-neutral release/backup/recovery runbook exists, while provider, operators and restore evidence remain open. The owner delegated P1-06 policy defaults to ADR 0029. Six-month share expiry is implemented locally under additive migration `20261127000600_result_sharing_expiry`; the [retention/deletion design](docs/retention-deletion-design.md) maps FK, immutability, private-file and backup constraints. No cleanup was run. Retention implementation, published privacy contact, accessibility review, named question bank/reviewer, Phase 1 exit, Phase 3 and deployment remain gated.

Owner direction on 2026-11-28 refreshed the public candidate journey and rating explanation (ADR 0030). The homepage now distinguishes quiz feedback from domain interview rubric scores and labels candidate transcript access as planned, not available. [The interview evidence plan](docs/interview-evidence-plan.md) defines a future P2-08 transcript slice after provider, consent, storage and retention decisions. P1-06 has a local-only authenticated privacy request form and admin queue (ADR 0031), plus an [operator/closure design](docs/account-closure-operations-plan.md) (ADR 0032). The owner confirmed the public privacy contact and operator are pending; production intake remains disabled. The [bounded accessibility review](docs/accessibility-review-2026-11-28.md) now includes a quiz keyboard focus fix and target-specific action names (ADR 0035), not full pilot acceptance. Next autonomous task: P1-07 local accessibility follow-up and release evidence; do not execute closure/deletion or enable real-candidate recording without the remaining gates.

### Every work session

1. Read `git status --short` and the relevant diff. There are substantial uncommitted product/design changes as of this review; preserve them. Never reset, overwrite, stage unrelated work, or assume all modifications belong to you.
2. Select one task ID. State the user-visible outcome and files likely to change.
3. Read the feature service, page, schema and relevant ADR before editing. Follow existing permissions and data flow.
4. Implement the smallest complete change. Fix the source of a problem; do not append another CSS override or swallow an exception to hide it.
5. Review the diff, perform proportionate verification, and record actual results. Respect the user's preference against spending effort on redundant tests or coverage expansion. A skipped check remains unverified; it cannot satisfy a release gate.
6. Update this task's status, `HN.md/context.md`, README when commands/behavior change, and an ADR when the architecture or design changes.
7. Report what changed, evidence, unresolved limits, and the next task. Do not say “production ready” based only on a successful build.

## 2. Product and boundaries

Linkus lets candidates study a defined syllabus, complete a structured assessment, understand their result, and share individual results with selected employer organizations. Professionals apply for approval by domain. Administrators manage content, approvals and access. Employers review evidence as one input to human hiring decisions.

- Current local modes: single-answer quizzes with automatic quiz scoring, approved-domain interview booking, human rubric evaluation and reviewed candidate-controlled sharing. Interview content and local demo data are synthetic.
- Current catalog: seven synthetic engineering tracks; broad coverage is demo content, not proof of assessment validity.
- Future modes: consented interview transcription and private AI practice. Neither is available today.
- Never imply that a score certifies overall job readiness or that this platform makes hiring decisions.
- A roadmap is not authorization to deploy, purchase services, enable recording, send messages, or delete data.

## 3. Repository map and current evidence

| Area | Source | Current condition |
| --- | --- | --- |
| Public homepage | `src/app/page.tsx` | Candidate journey and illustrative interview brief; owner visual acceptance remains open |
| Shared shell/style | `src/app/layout.tsx`, `src/app/globals.css` | Shared tokens and components under ADR 0081; decorative marks in `src/app/marks.tsx` |
| Authentication | `src/auth.ts`, `src/proxy.ts`, `src/lib/session.ts` | Clerk email/password, Google or GitHub sessions with explicit Clerk ID or numeric GitHub ID binding; Auth.js local demo guard; live sign-in not verified |
| Identity/organizations | `src/features/identity/service.ts`, administration service | Server roles and membership checks; production provisioning needs completion |
| Catalog | `src/features/catalog/service.ts`, `src/app/candidate/catalog-explorer.tsx` | Server data with client filters; bounded selectors |
| Assessment lifecycle | `src/features/assessments/service.ts`, `scoring.ts` | Row locking, one attempt/version, saved answers, expiry and atomic result |
| Results/access | `src/features/results/service.ts` | Explicit result data, live grants and organization membership checks |
| Administration | `src/features/administration/service.ts`, `src/app/admin/` | Domains/topics, draft editing/publication, applications, memberships and audits |
| Professional applications | `src/features/professionals/service.ts` | Approval by domain; local interview scheduling is in `src/features/interviews/` |
| Persistence | `prisma/schema.prisma`, `prisma/migrations/` | Initial PostgreSQL migration and immutable-content triggers |
| Local demo | `prisma/seed.ts`, `prisma/demo-questions.ts` | Synthetic, gated seed; preserve existing edits and published ML IDs |
| Verification | `tests/`, `.github/workflows/ci.yml` | Existing unit/database/browser coverage and CI config; remote CI result not established here |

The handover records prior successful checks. Those results belong to the revision checked, not every later edit. This roadmap review is source inspection, not a new test run or security certification.

### Concrete observations driving the next work

- P1-01 visual consolidation and P1-02 public/workspace navigation are implemented and have recorded rendered checks. Owner visual acceptance remains an explicit Phase 1 gate.
- P1-03 now uses structured server-action state, safe errors, pending/success feedback and malformed JSON handling. Continue to preserve these behaviors as P1-04 works through navigation and data states.
- `optionalActor()` now treats only expected inactive/missing-account `AccessError` as anonymous; unexpected service failures propagate for safe framework error handling.
- Clerk invitation-only onboarding with email/password, Google and GitHub is owner-approved and locally integrated (ADR 0034). Real-account acceptance still requires Clerk Dashboard configuration, provider keys and live checks; P1-02 workspace routing does not complete provisioning.
- The three recent architecture fixes are implemented: no cross-assessment score aggregate, pagination-independent candidate summary/status, and preservation of domain descriptions on reseed. Preserve them.

## 4. Design contract — mandatory

### Direction

[ADR 0081](docs/decisions/0081-modern-visual-system.md) replaces the editorial look at the owner's request on 2026-12-25; [ADR 0083](docs/decisions/0083-simpler-workspaces.md) simplifies page composition: one next step per screen, tabs instead of long stacked pages. Owner visual acceptance remains open. Rating rules stay in [ADR 0041](docs/decisions/0041-candidate-design-and-ratings.md).

Build a modern, engaging product with clear hierarchy, readable copy and an obvious next action. Use color, avatars, track icons and bars to help people scan real data. Never invent a number to fill a panel.

| Token | Value/rule |
| --- | --- |
| Page | `#F7F8FB` |
| Card | `#FFFFFF` with a thin border and soft shadow |
| Surface | `#EAEEFD` |
| Primary ink | `#111A3D` |
| Secondary text | `#505B7C` |
| Brand | `#3548E0` for actions, emphasis and focus |
| Accent | `#FFD056` for the main action on cobalt panels and small highlights |
| Type | DM Sans throughout; Arial fallback |
| Body | about 16px, line-height about 1.6, prose width no more than 65ch |
| Radius | 8px small, 12px controls, 20px cards; pills for navigation, filters and badges |

The tokens in `src/app/globals.css` are the source of truth. Use the shared tone classes for avatars, track icons and count tiles. Error and warning colors are for actual states and always carry a text label.

### Forbidden patterns

- No gradients, ambient glows, floating blobs, fake logos/testimonials/customer counts or invented outcome metrics.
- No feature-tile grids that repeat marketing claims; no nested cards around every paragraph. Cards group real records or controls.
- No centered giant slogan with two equal buttons. Use a left-aligned hero and one dominant action; secondary navigation should be quieter.
- No generic “Supercharge”, “Unleash”, “Next-gen”, “Seamless”, “Elevate”, “Revolutionize” claims.
- No implementation copy such as “Auto-saved to PostgreSQL” in candidate flows. Say “Saved” or explain the user consequence.
- No global CSS patches added to the bottom to defeat earlier patches. Refactor the relevant rule and remove obsolete declarations after checking their consumers.
- No visual redesign of unrelated routes inside a small bug fix. No new UI library, font family, accent or motion style without a recorded reason.

### Page composition

**Homepage:** explain the purpose in one heading and a short paragraph; primary action opens the product, secondary sign-in/demo link remains accessible. Show one purposeful, clearly illustrative report. Follow with a concise process and audience explanation using asymmetric splits or numbered rows. Avoid repeating the same claim in six sections. Move catalog detail into the candidate workspace. Demo selection is behind a click and only available under the existing development guard.

**Candidate:** prioritise study, start/resume, saved state, deadline, result and sharing. Status must be legible without color. Scores retain their domain/level/type/version context. No overall “best” or “average” score across incompatible quizzes.

**Employer:** show granted evidence, who shared it, domain/version/date and interpretation. No leaked answer keys, raw answers or verification references. No fabricated “verified” status beyond what the application actually verifies.

**Admin/professional:** concise queues, visible review state and reasons, accessible forms, real empty/loading/error states. Do not replace functional data with marketing panels. Scheduling counts stay absent until scheduling exists.

### Implementation and visual acceptance

1. Consolidate tokens and common button/input/table/status styles. Extract shared components only when two real consumers need the same behavior; avoid a speculative component framework.
2. Use CSS modules or clearly scoped selectors for page-specific composition. Keep layout out of sprawling inline styles; inline dynamic widths may be appropriate for data visualizations.
3. Preserve server components for data rendering. Client components are for genuine interaction; marketing explanation needs no client hydration merely for layout.
4. Choose representative pages before changing shared CSS: home, login, candidate, quiz, result, admin. Check them after shared changes.
5. Inspect actual rendering at 390px, 768px and 1440px, plus keyboard navigation and 200% zoom. Check overflow, clipped controls, sticky overlap, long names, empty data and error messages. A CSS search is not visual verification.
6. Ensure visible focus, native labels, correct landmarks, selected states (`aria-pressed` where appropriate), readable contrast and reduced-motion behavior. Meaningful text should normally be at least 14px, body at least 16px.
7. Check font loading and fallback. Current Google Fonts CSS is explicitly allowed by the owner. If self-hosting, record licensing/source and use local assets; do not silently swap fonts. Keep external CSS imports before expanded Tailwind rules.
8. Save synthetic screenshots to ignored local/test output. Record inspected routes and viewports in the handover. User acceptance remains outstanding until the owner approves the visual result; agent preference cannot substitute for that.

## 5. Ordered Phase 1 completion queue

Statuses: TODO, IN PROGRESS, BLOCKED (with reason), DONE (with evidence). P1-01 through P1-04 have implementation evidence; P1-05, P1-06 and P1-07 are IN PROGRESS; owner visual acceptance remains open.

### P1-01 — Consolidate visual rules

Status: DONE. Shared styles and responsive evidence are updated in the handover. A one-time quiz attempt was created only in the separate synthetic `linkus_preview` database for visual review. Owner acceptance of the visual direction remains a Phase 1 exit-gate item.

Files: `globals.css`, shared shell, necessary page-specific styles.
Remove superseded gradient/white/pill declarations and conflicting landing overrides. Fix fractional grids and dark-preview contrast. Apply the approved typography and 0–4px radii consistently. Preserve useful workspace layouts while removing decorative framing.

Acceptance: one understandable source for each token/common primitive; no overflow at target widths; no contrast regression; visual inspection recorded for representative routes, including the quiz. Implementation complete; owner design approval remains open at the Phase 1 gate.

### P1-02 — Finish the public product experience

Status: DONE for local implementation. Landing page, public/workspace navigation and post-login workspace routing were updated and visually reviewed. The 2026-11-28 owner-directed refresh explains profile, practice, domain booking and human review, and flags transcript delivery as planned (ADR 0030). Local demo routing was checked for candidate, employer, admin and interviewer applicant accounts. Production demo availability remains guarded by the existing `NODE_ENV` check; live OAuth was not configured here. Owner visual acceptance remains open.

Files: homepage, layout/navigation, login, relevant styles.
Reduce repeated copy and competing actions. Distinguish public navigation from workspace navigation where it improves clarity. Provide a visible, working demo/sign-in entry without putting a demo account grid on the homepage. Use honest availability labels for professional applications versus future interview delivery. Ensure unauthorized roles do not land on inaccessible workspaces after sign-in.

Acceptance: first viewport explains product and next action; demo path works locally; production exposes no demo provider; landing remains useful without fetching the database catalog; owner can review desktop/mobile screenshots.

### P1-03 — Make forms and failures usable

Status: DONE. Shared server-action forms preserve submitted values on failure, disable controls while pending, and expose success/error feedback. Actions keep authorization in feature services and Next redirect control flow outside catch boundaries. The attempt API distinguishes malformed/invalid input from unexpected server failures. See P1-03 handover and ADR 0010.

Files: actions, API handlers, session helpers, admin/professional/sharing forms.
Return structured expected validation errors, preserve entered values, show pending state, prevent accidental repeat action while pending, and show an explicit success outcome. Handle malformed question JSON and duplicate applications usefully. Catch only known access errors in optional session lookup; surface/log unexpected failures safely. Keep Next redirect/not-found control flow intact.

Acceptance: invalid input cannot mutate data; direct requests still enforce permissions; users can recover without a full-page generic error; logs contain no secrets, answers or private references.

### P1-04 — Close navigation and data-state gaps

Status: DONE. Candidate filters are URL-backed and retained through attempt pagination; selected filters expose pressed state. Candidate, professional and admin domain catalogs and result-sharing organizations have reachable pages beyond their former caps. Admin membership, application and audit pages; employer shares; and admin result review use full counts for next links and distinguish empty accounts from empty later pages. Account-wide summary labels were corrected. Browser checks covered candidate and admin routes at 390px; large synthetic datasets and inactive-account redirects were code-reviewed but not exercised. See handover and ADR 0011.

Files: candidate catalog, dashboard services, paginated admin/employer views.
Preserve filters through navigation and make selected filters accessible. Distinguish an empty page from an empty account. Replace silent list truncation with pagination/search where operators need access beyond pilot limits. Preserve full-account summary and catalog-version status independence from history pagination. Review access-loss behavior for signed-in but inactive users.

Acceptance: previously completed tracks remain completed on all history pages; totals are correctly scoped/labeled; users can reach all authorized records; next-page links do not imply more data when none exists.

### P1-05 — Establish real identity and provisioning

Status: IN PROGRESS for full acceptance; Clerk integration and local provisioning implemented (ADRs 0033–0034). Owner expanded invitation-only sign-in to email/password, Google and GitHub on 2026-11-28. The earlier live OAuth deferral for local-only development remains (ADR 0013). Explicit account binding, candidate provisioning, administrator bootstrap, employer membership/role assignment and production demo guarding have local evidence. Clerk Dashboard configuration, real-provider callbacks and real-account acceptance remain deferred, not passed. Follow `docs/github-onboarding.md` before any real-account pilot.

Files: auth, identity/organization services, admin provisioning, README/env documentation.
Owner decision recorded: Clerk email/password, Google and GitHub sign-in with invitation-only onboarding. Verify each method, explicit Clerk user ID or numeric GitHub ID mapping, least-privilege initial roles, controlled administrator bootstrap and post-login routing with real invited test accounts. Do not infer organization membership from an email domain or link identities by email.

Acceptance: a real provisioned non-demo identity can reach its authorized workspace; unrelated organizations remain isolated; deactivation/revocation affects the next request; demo identity remains impossible in production. Live-provider verification needs configured credentials—never invent success or request secrets in chat.

### P1-06 — Prepare the controlled pilot policies

Status: IN PROGRESS. Policy register and [source impact map](docs/pilot-policy-impact-map.md) are checked against shipped behavior, constraints and the original product prompt. Initial choices are in ADR 0028; owner-delegated defaults are in ADR 0029. Implemented locally: six-calendar-month employer result-sharing expiry from finalization, candidate-only historical access after expiry, denial of existing employer links and new shares, and additive migration backfill (`20261127000600_result_sharing_expiry`). The [retention/deletion design](docs/retention-deletion-design.md) maps current FKs, immutability triggers, résumé files, notification payloads, backups and restore safeguards. The authenticated privacy request form, private admin queue, one-open-request-per-type constraint and minimal audit are implemented for local synthetic data under [ADR 0031](docs/decisions/0031-privacy-request-intake.md) and migration `20261128000100_privacy_request_intake`. The [operator/closure plan](docs/account-closure-operations-plan.md) and ADR 0032 describe verified identity, review, revocation, file intents and retention dependencies. Production intake is disabled; no closure or deletion executes. The owner confirmed privacy contact/operator are pending. P1-06 and real-pilot gates remain open for actual content/reviewer selection, verified privacy contact/operator, accessibility review, retention execution and operational readiness.

This is pilot readiness work, not evidence that the original quiz slice never existed. Policy defaults are recorded in ADR 0029. Implement only the approved minimum behavior before public expansion; real-candidate use stays blocked on content review, privacy contact, accessibility, retention implementation and operational evidence.

Use new migrations for schema changes. The pilot grants no extra time and allows no assessment score/content correction; the separate interview-evaluation revision workflow remains distinct. Published question definitions stay frozen. Retention design must reconcile deletion, access revocation and audit minimization; do not execute cleanup while preparing the design.

Acceptance: policies and responsible operators documented; approved behaviors have permissions, audit events and recovery paths; synthetic questions clearly labeled; reviewed question bank selected for any real pilot. Unanswered policy decisions are explicit blockers for public launch.

### P1-07 — Operational readiness and release evidence

Status: IN PROGRESS. Local slices have evidence: attempt API bodies are capped at 16 KiB and strictly validated before service calls (ADR 0014); global baseline browser headers are set and confirmed in production HTTP responses (ADR 0015); save/submit responses emit minimal status, outcome and duration events without identifiers or submitted content (ADR 0016); unexpected processing errors log only the operation and exception class (ADR 0017); current GitHub Actions are pinned to official release commit SHAs (ADR 0019); and the high-severity `effect@3.20.0` advisory in Prisma's dependency tree is fixed by a scoped `3.22.1` override, with clean full and production audits (ADR 0027). A provider-neutral [release and recovery runbook](docs/operations-release-runbook.md) is drafted. Same-origin, authentication and feature-service authorization remain. HSTS, CSP, hosted proxy/origin configuration, abuse protection, durable/aggregated monitoring, provider-specific backup/restore evidence, named operational owners, and remote CI are still open.

On 2026-11-28 the Clerk integration revision passed a production build, lint, typecheck, a focused GitHub-ID binding test and a clean production dependency audit. A temporary local production server on port 3101 returned a login page with no demo-account button and the unconfigured sign-in state; it was stopped after the check. The local development server remains on port 3000. Clerk's actual configured branch and real accounts remain untested. The [bounded accessibility review](docs/accessibility-review-2026-11-28.md) found named interactive controls and no document overflow on three candidate routes at 390px. A later local quiz check reproduced and fixed focus loss during answer saves; question links and repeated booking/sharing actions gained descriptive names (ADR 0035), and four synthetic browser workflows passed. Full keyboard, screen-reader, accommodation, rendered booking slot and hosted checks remain open.

Review request validation/body limits, abuse protection appropriate to the chosen hosting model, safe error reporting, security headers and production origin/proxy configuration. Define hosted aggregation, access, retention, alert ownership and service objectives for the local save/submit failure and latency events without answer/key/reference logging. Identify pilot metrics: completion rate and registration-to-result time; reviewer agreement and recruiter shortlist time belong to later workflows and require actual collection design.

Verify dependency compatibility and security advisories against official sources at implementation time; do not upgrade every package merely because a newer major exists. Review prerelease auth/tooling choices explicitly. Pin CI actions/dependencies appropriately and verify actual remote CI for the intended commit. Document staging, backups/restoration, migration release steps, rollback/forward recovery and secrets handling before hosting. Deployment requires owner authorization.

Acceptance: local checks correspond to the current revision; CI outcome and commit are recorded; fresh-checkout setup works; production demo guard verified; operational limitations and ownership documented. A public launch remains blocked if production identity, data policies or backup recovery are unverified.

## 6. Phase 1 exit gate

Do not start Phase 2 implementation solely because the homepage looks better.

- [ ] P1-01 through P1-04 complete with evidence; owner has accepted the design.
- [x] P1-05 local-only deferral explicitly approved and recorded in ADR 0013. Production identity is not certified; live acceptance remains deferred.
- [ ] P1-06 policies resolved for the intended pilot audience; no silent guesses.
- [ ] P1-07 verification and remaining environment limits recorded.
- [ ] Original quiz, resume, expiry, atomic submit, version immutability, application review and sharing/revocation behavior remains intact.
- [ ] README, AGENTS, roadmap, ADR links and handover agree about current scope.
- [ ] No secrets/generated data included in the proposed commit; all user changes preserved.

The owner explicitly authorized P2-01 design to begin before this gate is satisfied (ADR 0018). This exception does not mark any checklist item complete or authorize a real-candidate pilot or deployment. Continue the Phase 1 gates in parallel. Public deployment is a separate decision. If the owner intentionally defers a gate item, record the exact deferral and its effect; never label it complete.

## 7. Phase 2 — expert interviews

Implement these sequential vertical slices in roadmap order when owner-authorized. The owner authorized local Phase 2 engineering on 2026-11-26 while Phase 1 gates remain open (ADR 0018). Keep the work in the monolith until evidence justifies separation. The authorization does not permit real-candidate use, external notifications, provider purchases or deployment.

| Order | Slice | Required behavior and acceptance |
| --- | --- | --- |
| P2-01 | Policy and model | Decide duration, cancellation/rescheduling windows, no-shows, approval revocation, conflicts and meeting provider. Define states/transitions and permissions in an ADR before migration. |
| P2-02 | Availability and booking | Approved interviewers publish availability by domain. Store instants in UTC; retain timezone identifiers where needed for recurring local-time rules. Handle DST/ambiguous times explicitly. Prevent overlapping interviewer/candidate bookings with database-backed transactional guarantees; simultaneous requests yield one successful booking. |
| P2-03 | Session lifecycle | Candidate/interviewer can perform only permitted cancellation/rescheduling transitions. Audit changes; recheck permissions and approval at booking and delivery. Persist attendance/completion. Show upcoming sessions in the professional desktop side panel and mobile main flow. |
| P2-04 | Delivery and notifications | Meeting links visible only to participants/authorized operators. Add notifications only with configured delivery and explicit authorization. Jobs are idempotent with retry/backoff and delivery status. No recordings by default. |
| P2-05 | Rubric scoring | Publish immutable rubric versions with anchored 0–4 criteria and weights totaling 100. Store evaluator, observations, criterion ratings and status. Score = sum(weight × rating / 4). Draft review remains private until approved publication. |
| P2-06 | Review and sharing | Detect/review declared conflicts; calibrate reviewers; preserve original revisions when corrected. New revisions require new sharing grants. Employer DTOs expose only approved content. Establish reviewer-agreement measurement using actual calibration data. |
| P2-07 | Candidate interview profile | Candidates maintain education, links and selected projects, upload a private résumé, and provide context only to their assigned, currently approved interviewer. Employers receive none of this profile. Production use requires private durable storage and retention/recovery decisions. |
| P2-08 | Consented transcript evidence (local demo implemented) | After provider and pilot privacy decisions, capture only with both participants' explicit consent; create a private versioned transcript, expose it to candidate and authorized reviewers, support correction review and retention/deletion. Never auto-score from transcript text or include it in employer DTOs by default. See [interview evidence plan](docs/interview-evidence-plan.md). |

P2-01 status: DONE for local synthetic-data modeling. Added the session table and additive migration using provisional defaults; see [ADR 0018](docs/decisions/0018-phase-two-start-and-interview-policy-proposal.md). Owner approval remains required before real-candidate use.

P2-02 status: DONE for local synthetic data. Availability publishing and booking use domain approval checks, explicit wall-time/DST handling, transactional overlap checks and audited slot reservation. Concurrent booking and participant-overlap smoke checks passed in an isolated local database; see [ADR 0020](docs/decisions/0020-one-time-interview-availability-and-booking.md). Lists are currently bounded to 100 entries without pagination. No notification or meeting-link delivery is enabled.

P2-03 status: DONE for local synthetic-data workflow. Participants can cancel or reschedule once until the provisional 24-hour cutoff; interviewers can start/complete sessions with active-account and domain-approval rechecks; participants can request no-show review after the provisional 15-minute grace period; administrators resolve reports and reassign/cancel sessions after approval revocation. Changes are audited, and a database check constrains reschedules and recorded outcomes. Participant pages show upcoming sessions; employers receive no session data. See [ADR 0021](docs/decisions/0021-interview-session-lifecycle.md). These defaults are not approved for real-candidate use.

P2-04 status: DONE for local engineering, with provider configuration and outbound delivery disabled. Meeting links require exact hosts in an empty-by-default allowlist, are returned only to authorized participants, and are cleared on every non-delivery transition. Booking and lifecycle changes enqueue minimal idempotent outbox records; an injectable dispatcher supports leases, delivery status, safe errors and capped exponential retry. No adapter or scheduled worker is configured; no real message has been sent. See [ADR 0022](docs/decisions/0022-interview-delivery-and-notifications.md), [ADR 0024](docs/decisions/0024-clear-terminal-interview-links.md), and [delivery configuration](docs/interview-delivery.md). Provider choice, host approval, delivery authorization, outbox retention and hosted worker operations remain open.

P2-05 status: DONE for local synthetic data. Admins create and publish immutable rubric versions with anchored 0–4 ratings and weights totaling 100. Approved interviewers submit evaluations only for their completed assigned sessions using the newest published version; the service calculates the score. Candidate access begins only after admin publication. Employer DTOs remain unchanged. Migration `20261126000600_interview_rubrics_evaluations` is additive; focused synthetic scoring/privacy smoke and mobile/tablet/desktop page checks passed. See [ADR 0023](docs/decisions/0023-immutable-interview-rubrics-and-evaluations.md). P2-06 is now complete for local synthetic data; owner and Phase 2 exit gates remain open.

P2-06 status: DONE for local synthetic data. Interviewers can declare potential conflicts; unresolved declarations pause session start and stay private to operators. Admin dispositions clear the declaration or recuse and route the session through reassignment. Corrections create immutable, reasoned revisions; candidates see the latest published revision and grant/revoke access per exact revision. Publishing a correction revokes grants to the superseded revision; the candidate must share the new revision explicitly. Employers use a separate DTO with approved ratings and scores only; observations and conflict details are excluded. Synthetic calibration cases accept independent reviewer ratings and report exact agreement only with at least two actual reviewers; otherwise the result is “Insufficient data.” Additive migrations `20261127000100_interview_review_sharing_calibration`, `20261127000200_interview_review_invariants` and `20261127000300_conflict_hold_tracking` are applied locally. Focused synthetic smoke passed revision immutability, exact grant/no-inheritance/revocation, employer redaction, recusal/reassignment, and insufficient/two-reviewer agreement. Candidate, professional and admin sections rendered at 390/768/1440px without horizontal overflow. See [ADR 0025](docs/decisions/0025-interview-review-revisions-and-sharing.md). Owner approval remains necessary for real-candidate conflict scope, correction policy, candidate disclosure and any observation sharing.

Phase 2 local engineering evidence: timezone/DST cases, concurrent booking, permissions, cancellation/rescheduling, notification retries through an injected provider, rubric arithmetic, publication, conflict disposition, correction history, exact revision sharing and calibration were exercised with synthetic data as recorded in `HN.md/context.md`. The Phase 2 real-candidate exit gate remains open until the owner approves conflict/correction/sharing/calibration policy and meeting-provider, outbound-delivery, retention and hosted-worker choices. No pretend session counts or unimplemented buttons.

P2-07 status: DONE for local development only. Candidate profile editing stores education, links and up to five projects; private PDF résumé upload, download, replacement and removal use an ignored local directory and a size/signature check. Interviewer preparation access checks active account, current domain approval and exact current session assignment; employer result DTOs are unchanged. Additive migrations `20261127000400_candidate_interview_profile` and `20261127000500_complete_candidate_resume_metadata` are applied locally. See [ADR 0026](docs/decisions/0026-candidate-interview-profile.md). Production/pilot use remains blocked on private durable storage, retention, deletion, backup and policy decisions.

P2-08 is IN PROGRESS. Local WebRTC, two consented MP4 feeds, offline Whisper and participant playback are implemented. The release still needs validated accuracy, consent and retention review, private durable storage, operator controls and real identity acceptance.

## 8. Phase 3 — private AI practice

2026-12-12 local update under [ADR 0043](docs/decisions/0043-private-practice.md). Seven scenarios, a three-turn practice UI, bounded usage and validated feedback are implemented. Optional loopback language-model inference needs model-specific evaluation. Earlier Phase 3 authorization notes describe prior scope.

1. Add a server-side provider interface with timeouts, budget/usage caps, structured output validation and safe error handling. Configure provider credentials outside source control.
2. Build text-first practice sessions tied to topics and defined prompts. Treat user/provider content as untrusted; do not let model output assign roles, change grants or run arbitrary tools.
3. Give actionable feedback and study links. Keep practice private and visually distinct from official assessment evidence.
4. Evaluate feedback quality with reviewed examples. No employer-facing AI score without explicit product approval, validation against human review and human publication approval.
5. Consider voice/recording only after access, consent, retention and deletion rules are decided. Never infer demographics, facial traits or emotions for scoring.

Exit: costs and failures bounded, invalid output handled, privacy enforced and feedback quality measured. A successful API response is not sufficient.

## 9. Phase 4 — employer workflow and measured scale

2026-12-12 local update under [ADR 0044](docs/decisions/0044-grant-scoped-recruiting.md). Filters, grant-scoped shortlists, candidate replies and administrator metrics are implemented. See [local rehearsal](docs/product-completion.md#local-rehearsal) for concurrency and recovery scope. Real measurement remains gated.

1. Add role-relevant filters on compatible shared evidence, organization-scoped saved shortlists, and candidate-controlled contact requests. Contact delivery requires authorization; do not silently expose email/profile data.
2. Keep grant/membership checks on saved views and exports. Define whether consent allows retention of exported material; do not promise deletion from an employer's existing copy.
3. Instrument recruiter time to shortlist and measure it in a real pilot.
4. Load-test submissions and bookings, inspect query plans and connection pooling, and verify backup restoration. Add indexes based on measured access paths.
5. Introduce workers/caches/separate deployment only for measured bottlenecks or real asynchronous jobs. Cache invalidation must preserve next-request revocation guarantees.

Exit: tenant isolation, relevant performance budgets, recovery procedures and measured improvement demonstrated. No microservice rewrite as a default roadmap step.

## 10. Engineering rules that apply to every phase

- Data flow: page/endpoint → feature service → domain rules/data access. Keep Prisma out of UI; scoring pure and directly callable. Avoid a generic repository/service abstraction without a concrete need.
- Validate inputs server-side with Zod. Never trust client scores, roles, organization IDs as authority, deadline values or hidden form fields.
- Check ownership, active account, role/domain approval, organization membership and sharing grants on every protected operation as applicable. UI hiding is not authorization.
- Return explicit minimal DTOs. Answer keys remain server-side except authorized content administration. Never send raw answers/references to employers.
- Preserve row locks/uniqueness for official attempts and atomic result creation. Avoid check-then-write race conditions. Preserve frozen published versions and audit sensitive transitions.
- New schema changes need committed additive migrations, existing-data consideration and recovery notes. Never modify applied migrations or reset user data to make verification pass.
- Keep dev seeds idempotent and non-destructive. Preserve `ml-v1` fixture IDs and deterministic keys; do not present those keys as a real reviewed assessment bank.
- Use bounded queries, stable pagination and deliberate summary queries. Do not sum incomparable scores or hide truncated data behind misleading totals.
- Handle expected business failures explicitly. Log unexpected failures with safe correlation/context; never credentials, answer contents or private review evidence.
- Keep strict TypeScript. No blanket `any`, broad lint suppression, disabled authorization or removed validation to make checks green.
- Keep dependency changes intentional and pinned with the lockfile. No CDN JavaScript or client-side provider secrets.

## 11. Verification, documentation and handover

Choose checks based on the change and session instructions. Do not add redundant tests just to claim coverage. Database permission/concurrency changes need behavioral evidence; pure CSS changes need rendered inspection. Documentation-only work needs link/content review, not a full application suite.

Relevant commands (PowerShell uses `.cmd`):

```text
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run test:e2e
git diff --check
```

Use the existing isolated test databases. Do not consume real candidate attempts for testing. Respect user requests to skip unnecessary checks and clearly state remaining verification limits. A release gate requiring skipped evidence stays open.

For each completed task, append to the handover:

```text
Date / task ID / status:
User-visible change:
Files and design/architecture decision:
Checks actually run and outcomes:
Screenshots/commit/CI evidence when relevant:
Remaining blocker or explicit deferral:
Next task ID:
```

Update README for setup, routes, demo flow or operating-policy changes. Update this roadmap for status/priority changes. Update AGENTS only for durable working rules. Preserve the framework-generated AGENTS block. Do not create conflicting `agent.md`, `AGENT.md`, and `AGENTS.md` instruction sources; the canonical file is `AGENTS.md`.

Commit/push only within user authorization, inspect the exact diff first, and retain the configured user identity. No AI/GPT co-author attribution. Never force-push or deploy as an incidental part of a UI change.

## 12. Suggested instruction to give the next agent

> Read AGENTS.md and AGENT_ROADMAP.md, inspect the current diff and HN.md/context.md, then complete only the task named under “Next task for the next agent.” Follow the design contract in section 4 exactly. Preserve functional flows and existing work. Fix problems at their source, perform proportionate verification, and document actual results and remaining issues. Continue Phase 2 only within the owner's 2026-11-26 local engineering authorization; do not claim real-candidate or pilot acceptance. Finish by naming the next task.

# Codex build prompt for a skills assessment and hiring platform

## Your assignment

Act as the lead product engineer and build Phase 1 of an end-to-end software product. Start by inspecting the repository and its instructions. If it is empty, scaffold the application. Write a short architecture decision record covering the stack, module boundaries, and selection criteria, then implement the first workflow in the same session. Work in small, runnable increments. Use synthetic demo data and run the application and tests locally.

## Product brief

When a company opens a role, it may receive thousands of applications and spend substantial time deciding who to interview. Build a platform that assesses candidates in specific domains, starting with AI and machine learning. Candidates complete structured assessments or interviews. Verified industry professionals can host and score interviews using defined rubrics. Companies can review assessment evidence shared by candidates to build a shortlist and decide whom to interview.

A result must explain what was assessed, how it was assessed, and what the score means. Use the result to support recruiter judgment. A passing score does not guarantee job readiness across roles or levels. Measure success during a pilot by assessment completion, time from registration to result, agreement between reviewers, and recruiter time to shortlist.

## Product areas and access

Build three primary workspaces. Use an authenticated employer results view under a separate route to give companies access without putting recruiters inside the administration workspace. Use one sign-in system with server-side permissions. A working professional can act as a candidate and, after separate approval, as an interviewer.

| Workspace | Responsibilities |
| --- | --- |
| Candidate, including students and working professionals | See how the platform works, explore domains, view syllabi and study topics, take quizzes, and review personal results. Later choose AI practice or a verified expert interview. Control which companies can access each result. |
| Professional interviewer | Submit domains, years of experience, a professional profile, and supporting references for review. Once approved for a domain, publish availability, manage interviews, see how many sessions were booked and completed, and rate assigned candidates using the interview rubric. Show upcoming sessions in a compact side panel on desktop and in the main flow on mobile. |
| Platform administration | Manage domains, syllabi, assessment content, rubric versions, interviewer applications, employer access, result review, and audit history. Keep review status and actions visible. |
| Employer results view | Authenticated recruiters see only published results explicitly shared with their organization. Show the candidate's agreed display name, domain, level, assessment type, score and score breakdown, assessment date, and feedback approved for sharing. Later add job-specific filters and shortlists. |

Use a simple interface with accessible forms, clear actions, and useful empty states. A candidate dashboard should make it immediately clear what to study, what to take next, and where to find results.

## Recommended architecture

Use a **modular monolith** backed by PostgreSQL. Keep a single deployable application and divide the code by product capabilities so a workload can move out later if measured demand justifies it.

| Layer | Default choice | Reason |
| --- | --- | --- |
| Web application | Next.js App Router, React, TypeScript, Tailwind CSS | Build the dashboards and server endpoints in one repository with shared types. |
| Data | PostgreSQL, Prisma ORM, committed migrations | Users, memberships, attempts, results, sharing grants, and bookings have relationships that benefit from database constraints and transactions. |
| Identity and validation | Auth.js with a supported provider or another established identity library that fits the existing repo. Use Zod for application inputs. | Keep sign-in and session management separate from authorization. Check ownership, roles, and organization membership on the server. |
| Local development and verification | Docker Compose for PostgreSQL, pnpm with a lockfile, Vitest for domain logic, Playwright for the main browser workflow | Reproduce the assessment and sharing workflow locally and in CI. |

Pin compatible supported dependencies. Preserve equivalent tooling already established in the repository. Keep the request flow simple: page or endpoint → application service → domain rules and data access. Organize by feature: identity and organizations, catalog, assessments and scoring, results and sharing, professional verification, and administration. Keep scheduling and interview delivery as future feature modules. Reuse thin data-access functions and keep Prisma calls out of UI components. Use a strategy for quiz, human rubric, and future AI practice scoring once there are multiple implementations. Keep the first quiz scoring function pure and directly testable.

Use database transactions and uniqueness constraints to make submission and result creation atomic and safe to retry. Index foreign keys and common query paths such as candidate attempts, organization grants, and upcoming bookings. Paginate list views. Add a background worker for email, reminders, and AI jobs when those workloads exist. Add shared caching only after measuring a recurring bottleneck. For a hosted pilot, use managed PostgreSQL with backups, a supported Node deployment, a separate staging environment, and migrations executed as a release step. Track submission failures and latency without logging candidate answers, assessment keys, or reviewer evidence.

## Data model and scoring

Phase 1 entities include User, UserRole, CandidateProfile, Organization, OrganizationMembership, InterviewerApplication, Domain, SyllabusTopic, Assessment, AssessmentVersion, Question, Option, Attempt, AttemptAnswer, Result, ResultShare, and AuditEvent. Use foreign keys and access checks to enforce ownership. Assign admin roles and employer memberships through authorized provisioning. A pending interviewer application grants no interviewing permissions.

A published assessment version freezes questions, answer keys, points, the time limit, and scoring rules. An attempt is tied to that version. Keep answer keys on the server. For the first assessment, use single-answer multiple-choice questions with equal points and no negative marking. Calculate the percentage as points earned divided by total possible points times 100. Unanswered items earn zero. Store points, maximum points, the percentage, and assessment version, and show a topic breakdown with counts. Reject scores for an assessment with zero possible points. Compare results only within clearly compatible assessment types, domains, levels, and versions.

For later expert interviews, publish a rubric with role-relevant criteria, weights, and anchored 0–4 performance levels. Example criteria are technical accuracy, problem solving, and ability to explain decisions. Compute the human-reviewed score as the sum of each criterion's weight multiplied by its score divided by 4, with weights totaling 100. Store criterion ratings, supporting observations, rubric version, evaluator, and review status. A corrected evaluation produces a new revision with audit history and requires a fresh sharing grant for that revision. Keep AI practice feedback private by default. If employer-facing AI-assisted evaluation is later proposed, require validation against human reviewers and human approval before publication. Exclude demographic, facial, voice, and emotion inferences from scoring.

## Implement Phase 1 now

1. **Foundation.** Set up the application, database, authentication, server-side permission checks, migrations, and a development-only seed. Supply a repeatable way to use local demo accounts for a candidate, a professional, an administrator, and two unrelated employer organizations. Keep demo identity out of production. Seed starter AI and ML syllabi and one published beginner ML quiz with 10 synthetic questions.
2. **Candidate journey.** Sign in, browse domains and syllabi, start the ML quiz, answer questions, submit, and view the persisted result and topic breakdown. Use the server clock to determine the deadline. Save answers as the candidate goes so refresh can resume an attempt. On expiry finalize saved answers and reject further edits. Use one official attempt per candidate per assessment version for the pilot. Show score, date, assessment version, and an explanation of its scope.
3. **Interviewer and admin workspaces.** Let professionals submit an experience profile and see its status. Let administrators approve or reject the application with a reason, manage syllabus topics, and draft and publish assessment versions. Audit approval, rejection, and publication. Add a simple interviewer dashboard with application status. Implement scheduling and human scoring in Phase 2.
4. **Employer results and sharing.** Let a candidate share an individual published result with a specific administrator-provisioned employer organization and revoke it. Only active members of that organization may see the shared result. Revocation must take effect on the next request. Record grants and revocations. Keep private notes, raw answers, and verification material outside employer responses.

### Definition of done

- A fresh checkout can start with documented commands for installing dependencies, starting PostgreSQL, applying migrations, seeding, and running the app. Include an example environment file without secrets.
- A candidate can complete the 10-question quiz and see a predictable score. Include a tested example such as seven correct answers producing 70%.
- Refresh preserves an in-progress attempt. Duplicate submissions produce one result. Expired attempts accept no new answers. Editing a draft assessment version leaves previous attempts traceable to their original version.
- The admin can review an interviewer application. A pending interviewer cannot take restricted actions, including through direct server requests.
- The intended employer can open the shared result. A different employer and a different candidate cannot open it by guessing its URL. Revoking or losing membership blocks the next request, even if the employer still has the URL.
- Run lint, type check, unit tests, the production build, and browser verification of the candidate-to-employer workflow. Report the commands and any environment-dependent checks that could not run. Provide a short demo walkthrough with the local routes and demo identities.

## Roadmap after Phase 1

| Phase | Scope |
| --- | --- |
| 2. Expert interviews | Approve professionals per domain. Add timezone-aware availability, booking, cancellation, rescheduling, meeting links, reminders, attendance and completion counts, and rubric-based reviews. Store times in UTC, display participants' time zones, enforce conflict-free booking in the database, and audit published reviews. |
| 3. AI practice | Add a text-first mock interview with domain-specific questions, actionable feedback, and links back to study topics. Keep provider calls behind a server-side interface with timeouts, usage limits, and output validation. Introduce voice or recording only after defining access, retention, and consent. |
| 4. Employer workflow and scale | Add role-specific filters for verified skill evidence, saved shortlists, and candidate contact requests. Load-test simultaneous submissions and bookings, verify backup restoration, and use measurements to decide which jobs need asynchronous workers or separate deployments. |

For the pilot, prioritize a small, reviewed question bank over broad catalog coverage. Make scoring criteria visible to candidates. Add reviewer calibration, a candidate correction request, accommodations such as extra time, and configurable data retention before expanding the public assessment program. Define retake, result expiry, and reviewer conflict-of-interest rules with the product owner before introducing additional assessment modes. Use job-relevant evidence and keep hiring decisions with people.

## Execution boundary

Start coding after recording the short architecture decision. Land the candidate quiz and employer sharing as a working vertical slice before polishing dashboards. Then complete the Phase 1 interviewer and admin flows and run all verification. Stop at the Phase 1 boundary, with any genuine blockers clearly identified. Keep later-phase plans in the README or architecture record. Use local development defaults and leave deployment decisions to the project owner.

## Architecture references

- [Next.js authentication and authorization guide](https://nextjs.org/docs/app/guides/authentication)
- [Prisma with Next.js](https://www.prisma.io/docs/guides/frameworks/nextjs)
- [PostgreSQL constraints](https://www.postgresql.org/docs/current/ddl-constraints.html)
- [Auth.js role-based access control](https://authjs.dev/guides/role-based-access-control)

# ADR 0026: Candidate profile and interview preparation context

- Status: Accepted for local synthetic development
- Date: 2026-11-27 (Asia/Calcutta)
- Owner: Project owner

## Context

Candidates need a place to upload a résumé and provide education, a short profile, links, and projects they want to discuss. Interviewers need this context to prepare for an interview. The existing `CandidateProfile` only held a display name, and employer result sharing is an intentionally separate, narrow workflow.

## Decision

- Extend the candidate-owned profile with a headline, summary, institution, degree/program, graduation year, portfolio/GitHub links, and up to five selected projects.
- Accept PDF résumés only, with a 5 MiB file limit. Check the declared MIME type, size, and PDF signature on the server; generate an opaque storage key and sanitize the display filename.
- Keep files outside public assets under `.local/private-resumes/`, which is ignored by Git. Serve them only from authenticated, no-store endpoints.
- A candidate may view, replace, or remove their own résumé. An interviewer may read the profile and download the résumé only when an active account is the currently assigned interviewer, retains approval for the session's domain, and the session is scheduled, in progress, or completed. Assignment changes and approval revocation remove access on the next request.
- Employers receive no candidate profile or résumé through result sharing. Interviewers see only candidate-provided interview context; this is not an assessment result or hiring recommendation.
- Store profile fields and projects in PostgreSQL. Replace projects transactionally and serialize résumé replacement against the user's profile row to avoid inconsistent metadata during concurrent uploads.
- This file adapter is for local development only. Before real-candidate use, choose and configure durable private file storage, define retention/deletion and backup handling, and review this data's policy impact. No production storage provider or retention period is assumed here.

## Alternatives considered

- Public static uploads: rejected because a guessable or copied URL would bypass application authorization.
- Store PDF bytes in PostgreSQL: rejected for this local slice because it couples database growth and backup handling to file upload without a selected production storage policy.
- Expose the profile to employer accounts: rejected because candidates requested interview preparation context, while employer access currently depends on explicit grants to narrowly scoped evidence.
- Capture a profile snapshot at booking: deferred. The assigned interviewer reads the candidate's current profile; versioning and disclosure timing need a product policy before snapshot semantics are useful.

## Consequences

- Candidate workspace includes a profile editor and a private résumé upload/download/remove flow.
- Interviewer session rows link to a preparation page, and profile/resume reads re-check session assignment and current domain approval server-side.
- Additive migrations `20261127000400_candidate_interview_profile` and `20261127000500_complete_candidate_resume_metadata` preserve existing candidate profiles and enforce complete, bounded résumé metadata.
- Local `.local` files are not durable across machines or ephemeral hosting. This feature is not enabled for production/pilot readiness until private storage, retention, recovery, and owner policy decisions are completed.
- The candidate controls the text and links they submit; interviewers should validate claims through their normal interview process.

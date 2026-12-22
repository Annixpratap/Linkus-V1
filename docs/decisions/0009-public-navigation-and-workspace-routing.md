# ADR 0009: Keep public navigation distinct from role workspaces

Date: 2026-11-25 (Asia/Calcutta)
Status: accepted for Phase 1 implementation; live OAuth remains unverified.

## Context

The homepage linked public visitors directly into candidate, employer and interviewer workspaces, then repeated the same calls to action and catalog detail on the landing page. Provider sign-in always redirected to the candidate route even when the provisioned account belonged to an employer or administrator. The landing copy also implied that interview delivery and rubric scoring were already available.

## Decision

Keep public links on the homepage sections and show signed-in users navigation only for workspaces their server-loaded account roles support. Send provider sign-in to `/workspace`, which routes by server-side roles in this order: administrator, employer, candidate. Keep the existing explicit demo destinations, since the interviewer-applicant demo account uses the candidate role for assessment access. If an active account has no recognized role, return it to sign-in with a clear account-assignment message.

Keep the public landing concise: explain the current assessment workflow, its candidate/employer/professional capabilities, and the synthetic content/assessment limits. Link catalog detail to the candidate workspace. Label interview delivery and scoring as future work.

## Alternatives

- Redirect every provider account to `/candidate`: rejected because employers and administrators then hit an unauthorized workspace.
- Show every workspace link to all signed-in users: rejected because navigation points people toward pages they cannot use.
- Keep the full catalog and audience sections on the public page: rejected because this repeats workspace content and obscures the product's main action.
- Add role selection from client-submitted fields: rejected because identity and role must come from the authenticated account.

## Consequences

One small server route resolves the first workspace after provider sign-in. Public and role-specific navigation are easier to distinguish. Demo sign-in remains local only. Provider-specific redirects require live credentials to verify, and public copy must be updated when Phase 2 capabilities ship.

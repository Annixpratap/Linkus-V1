# ADR 0033: Clerk session with explicit Linkus GitHub binding

Date: 2026-11-28 (Asia/Calcutta)
Status: implemented locally; live-provider acceptance open.
Scope: P1-05 real identity and provisioning.

## Decision

Use Clerk for real sign-in while retaining the owner's GitHub-only, invitation-only pilot policy. Clerk Dashboard must use invite-only access, GitHub as its sole sign-in connection, and production GitHub OAuth credentials. The app enables Clerk only when both its publishable and secret keys are configured. Synthetic Auth.js credentials remain available only for local development when no Clerk key is set and `DEMO_AUTH=true`; they are disabled in production. A partial Clerk key configuration never re-enables the demo.

On each authenticated request, the server retrieves the Clerk user's linked external accounts, requires exactly one numeric GitHub provider user ID, looks up that exact ID in the Linkus invitation table, and reloads active Linkus roles and organization permissions. Repeated reads within one server render share the same result. A Clerk user, invitation email, username, or matching email does not automatically create, link, promote, or reassign a Linkus account. The existing operator CLI remains the controlled account bootstrap and invitation path. No database migration is needed.

This replaces the direct Auth.js GitHub provider proposed in ADR 0012 and documented in ADR 0013. ADR 0013's owner-approved local-only deferral and employer membership rules still apply. The new provider setup and live acceptance steps are in `docs/github-onboarding.md`.

## Rationale and alternatives

Clerk provides a managed sign-in session and GitHub connection while Linkus retains its own authorization and explicit numeric account binding. Keeping direct Auth.js GitHub sign-in would require maintaining two live provider paths and conflicted with the owner's request to use Clerk. Linking by verified email or automatically provisioning any Clerk account would let a provider account or email change grant unintended roles; reject both. Trusting Clerk metadata for Linkus roles would separate the authorization source from live organization membership and revocation; reject that too.

## Consequences and verification boundary

Clerk Dashboard configuration, GitHub OAuth callback, invitation delivery, linked external account ID mapping and real-account access have not been verified here because keys and a real account are absent. The app's request path calls Clerk's backend user API to read linked accounts; provider availability and latency therefore affect authenticated requests. A production launch must measure this path and complete the live acceptance in `docs/github-onboarding.md`. A future provider-ID cache would need a revocation and identity-change design first.

Local build, lint, typecheck, focused identity-binding tests and synthetic browser checks may verify code paths, but they do not close P1-05. Phase 1, pilot and deployment gates remain open.

Provider references: [Clerk invite-only mode](https://clerk.com/docs/guides/secure/restricting-access), [GitHub connection](https://clerk.com/docs/guides/configure/auth-strategies/social-connections/github), [backend external accounts](https://clerk.com/docs/reference/backend/types/backend-external-account), [Next.js middleware](https://clerk.com/docs/reference/nextjs/clerk-middleware).

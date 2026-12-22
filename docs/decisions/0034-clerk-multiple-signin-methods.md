# ADR 0034: Invite-only Clerk sign-in with three methods

Date: 2026-11-28 (Asia/Calcutta)
Status: local implementation; live provider acceptance open.
Scope: P1-05 identity provisioning.

## Owner decision

The owner requested email/password and Google sign-in alongside GitHub because GitHub-only access complicates testing. Clerk remains the session and credential provider. The pilot remains invitation-only; adding methods does not authorize public registration or real-candidate use. Clerk Dashboard must enable email/password, Google, and GitHub and retain Invite-only access mode. Clerk stores and verifies passwords; Linkus does not receive them.

## Linkus authorization design

Add a nullable, unique `User.clerkUserId` through migration `20261128000200_clerk_user_identity`. An operator can provision a new account with exactly one explicit identity binding: a Clerk user ID for email/password or Google, or a numeric GitHub account ID for the existing GitHub path. The CLI still requires an active admin for ordinary invites and a fresh database for first-admin bootstrap. It rejects duplicate provider IDs and case-insensitive email collisions without automatic linking or reassignment. The account email is contact/display data, never an authorization key.

On each protected request, Linkus resolves the signed-in Clerk user ID and any linked numeric GitHub ID against active local accounts. If both IDs point to different accounts, if a stored binding differs, or if a linked GitHub account is ambiguous or invalid, access is denied. Current roles and organization memberships remain in Linkus services. Existing GitHub invitations remain valid without data rewrite; an existing invitee can use another method on the same Clerk account if its GitHub connection remains linked. A separate Clerk account with the same email needs a reviewed recovery process.

## Alternatives and consequences

- Automatic email linking was rejected because a matching address is not proof that two provider identities should share Linkus permissions.
- Replacing the numeric GitHub binding with a Clerk-only binding would invalidate existing invitations and require a broad account migration. Keep both explicit routes with conflict denial.
- Open sign-up would change the pilot policy. Retain invite-only Clerk configuration and Linkus provisioning.

The new method requires an operator to read and verify a Clerk user ID after the invited person accepts a Clerk invitation. Until then the person can authenticate to Clerk but cannot enter a Linkus workspace. A local build and synthetic tests cannot verify Dashboard settings, delivery, real OAuth callbacks, or password recovery. Complete the three-method live acceptance in `docs/github-onboarding.md` before a real-account pilot.

This ADR supersedes ADR 0033's GitHub-only method restriction and refines its identity binding. ADR 0033's local demo boundary, no-email-matching rule, and live-acceptance requirement remain.

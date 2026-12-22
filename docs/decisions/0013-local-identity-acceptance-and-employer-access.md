# ADR 0013: Local identity acceptance and employer access

Date: 2026-11-25 (Asia/Calcutta)
Status: local implementation accepted; live OAuth acceptance explicitly deferred by owner.

## Owner decision and boundary

The owner chose “Defer live OAuth for local-only development.” The GitHub client ID and secret are absent locally. This defers the real-provider callback and real-account acceptance checks, and permits continued local Phase 1 work. It does not establish production identity readiness, authorize deployment, or waive the remaining Phase 1 gates. Reopen the live checks in `docs/github-onboarding.md` before any real-account pilot.

## Employer provisioning decision

The organization-membership form must reuse an active, previously invited account. It must not create an unbound user by email. The service normalizes the submitted email, rejects ambiguous case variants, checks identity state, and grants the `EMPLOYER` role and organization membership in the same transaction. Repeated grants use existing rows. Local demo identities remain usable only under the existing non-production demo guard. Inactive organizations cannot receive new grants.

The role makes the employer workspace discoverable. Each result request still requires live active organization membership and a candidate sharing grant. Revoking a membership does not remove the employer role or unrelated memberships; a role alone never grants result access.

## Alternatives and consequences

- Creating an employer user directly in the membership form leaves it without the GitHub account binding required for sign-in. Rejected in favor of the existing invitation workflow.
- Granting only membership leaves workspace routing and navigation pointing at the candidate area. Rejected in favor of atomic role and membership assignment.
- Removing the employer role on every revocation could disrupt other organizations. Retain it as workspace classification and enforce data access through live membership queries.

Existing users and organization records are preserved. No migration is needed. Seeded accounts and existing memberships are not rewritten automatically; an authorized repeat grant can repair a missing employer role.

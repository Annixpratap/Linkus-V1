# Clerk invitation-only onboarding: email, Google, and GitHub

Clerk handles real sign-in with email and password, Google, or GitHub. Linkus separately authorizes an explicitly invited Clerk user ID or numeric GitHub account ID. An email address, GitHub username, matching domain, or Clerk sign-in alone never grants a Linkus role. The synthetic Auth.js demo is available only in non-production development when `DEMO_AUTH=true` and Clerk keys are absent.

## Configure the identity provider

1. Create a Clerk application. In Clerk Dashboard, set **Access mode** to **Invite-only**. Under **User & authentication**, enable email as a sign-in identifier and **Password**. Under **SSO connections**, enable **Google** and **GitHub** for sign-up and sign-in. Do not enable public registration. Clerk's sign-in component displays the methods enabled in that instance; repository code cannot turn Dashboard methods on. For production, configure your own Google and GitHub OAuth credentials using Clerk's displayed callback URLs. Development instances can use Clerk's shared social credentials.
2. Set `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` in the application's environment **before building and running** it. The publishable key is public; the secret key must stay in secret storage. Both must be present. Never commit either value or send them in chat. Keep `AUTH_SECRET` for the separate local synthetic demo only. Apply migrations with `npm run db:migrate` before starting the application.
3. Send a Clerk invitation to the intended person through Clerk Dashboard. For email/password or Google, let the person accept it, then read the resulting **Clerk user ID** (`user_...`) from the Dashboard and independently confirm the intended Linkus role. For GitHub, independently verify the **numeric GitHub account ID** through a trusted channel. The invitation email is delivery metadata, never the Linkus identity binding. A newly signed-in person may see an access notice until an operator provisions the Linkus identity below.

Provider references: [invite-only access](https://clerk.com/docs/guides/secure/restricting-access), [email/password options](https://clerk.com/docs/guides/configure/auth-strategies/sign-up-sign-in-options), [Google](https://clerk.com/docs/guides/configure/auth-strategies/social-connections/google), [GitHub](https://clerk.com/docs/guides/configure/auth-strategies/social-connections/github), and [Next.js environment variables](https://clerk.com/docs/guides/development/clerk-environment-variables). Dashboard configuration must be checked in the actual environment.

## Provision Linkus access

An authorized operator uses a trusted terminal with database credentials. For the first administrator, use a fresh, migrated database without demo seed data. Choose **one** binding: a confirmed Clerk user ID for email/password or Google, or a confirmed numeric GitHub ID:

```sh
npm run identity:invite -- --bootstrap-admin --clerk-user-id user_CONFIRMEDID --email owner@example.com --name "Owner Name"
```

Bootstrap rejects any database that already contains an administrator, including a seeded demo administrator. It does not promote or overwrite existing users. Save the returned internal user ID for subsequent invitations.

Invite a candidate using their confirmed Clerk user ID:

```sh
npm run identity:invite -- --actor-id ADMIN_USER_ID --clerk-user-id user_CONFIRMEDID --email candidate@example.com --name "Candidate Name"
```

For GitHub-only invitations, substitute `--github-id NUMERIC_ID` for `--clerk-user-id user_CONFIRMEDID`. Provide exactly one provider ID. The CLI provisions the Linkus account; it does not send a Clerk invitation, set a password, or create a Google/GitHub account. A new account receives only the candidate role. For an employer, an administrator separately grants organization membership to an already active invited Linkus account. The admin form assigns the employer workspace role and organization membership atomically. Organization membership is never inferred from an email domain. Each result request still checks live membership and the candidate's sharing grant.

Duplicate Clerk IDs, numeric GitHub IDs and email casing collisions fail without relinking an existing user. If a Clerk user matches one Linkus account by Clerk ID and another by linked GitHub ID, access is denied. Deactivation blocks the next protected request. Reassigning or merging identities requires a separately reviewed recovery policy; the CLI has no reassignment option. An existing GitHub invitee may use other methods only on the **same Clerk account** that retains the linked GitHub identity; a second Clerk account with the same email is not linked automatically.

## Live acceptance before any real-account pilot

With real Clerk keys and all three methods configured, verify email/password, Google, and GitHub sign-in with invited test accounts. Check that an uninvited Clerk account, a different Clerk user ID, a different GitHub account, and conflicting bindings cannot open a workspace. Verify administrator bootstrap, least-privilege candidate access, employer organization isolation, immediate Linkus deactivation/revocation on a fresh request, and the absence of synthetic demo sign-in in production. Check that the actual Clerk instance remains invite-only and exposes only the intended three methods.

The owner deferred live provider acceptance for local-only development on 2026-11-25 (ADR 0013). Clerk integration and local checks do not close P1-05 or authorize real-candidate use. Provider availability, invitation delivery, actual callbacks, Clerk ID binding and linked GitHub ID mapping remain unverified until the live acceptance above is performed.

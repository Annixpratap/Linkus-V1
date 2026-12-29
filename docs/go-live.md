# Going live

For the owner and whoever runs the release. Prepared on 2026-12-25. Nothing has been deployed. The [release runbook](operations-release-runbook.md) covers backups, restores and secrets in more detail.

## Before real people use it

| Needed | Who |
| --- | --- |
| Domain name, Render account and Clerk application | Owner |
| Monitored privacy email and a named person who answers it | Owner |
| Independent reviewer for the quiz questions | Owner |
| Privacy policy and terms, checked by a lawyer | Owner |
| Person responsible for backups and incidents | Owner |
| Accessibility review | Owner arranges |
| Scheduled deletion at 30 days, 90 days, 12 months (see "Known gaps") | Engineering |

Staging with made-up people needs only the first row.

## 1. Set up sign-in

Follow [Clerk onboarding](github-onboarding.md). Use one Clerk instance for staging and another for production. Keep both invitation-only.

## 2. Create the site on Render

1. Check that both CI jobs passed for the commit you will release.
2. In Render, create a Blueprint from this repository. It reads [render.yaml](../render.yaml): one web service, a 1 GB private disk for résumés and a PostgreSQL 17 database. These are paid plans. Check the price shown before you confirm.
3. Fill in the values Render asks for.

| Setting | Value |
| --- | --- |
| `APP_ORIGIN` | The exact public address, such as `https://app.example.com`. A wrong value blocks quiz saves and sign-in. |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | From Clerk. It is compiled in, so rebuild after changing it. |
| `CLERK_SECRET_KEY` | From Clerk. Keep it secret. |
| `PRIVACY_CONTACT_EMAIL` | The monitored address. Privacy requests stay closed until it is set. |
| `INTERVIEW_MEETING_ALLOWED_HOSTS` | Exact meeting hosts, such as `meet.google.com`. Empty means interviewers cannot add a link. |

4. Attach the domain in Render, then update the DNS records it shows.
5. Open `/api/health`. It returns `ok` only when the database, résumé disk, public address and sign-in are ready. If it does not, the service log names the failing part.

Migrations run before each release. Releases start only when someone presses deploy. A release restarts the single instance, so expect a short interruption.

On another host, build the [Dockerfile](../Dockerfile), run `node node_modules/prisma/build/index.js migrate deploy`, keep a persistent disk at `/data`, and run one instance behind HTTPS. Keep the listen address at `0.0.0.0`: a loopback address breaks sign-in behind a proxy.

### Free staging (Render free plan and Neon)

[ADR 0084](decisions/0084-free-staging-on-render-and-neon.md) records the free setup. Create a Neon project, run `migrate deploy` against it, then create a Render free web service with the Docker runtime and these extra values: `DATABASE_URL` (the Neon address), `MIGRATE_ON_START=true` and `RESUME_STORAGE_DIR=/data/resumes`. There is no disk on the free plan, so résumés are lost on each restart. Use synthetic data only. On Windows Git Bash, set `MSYS_NO_PATHCONV=1` before CLI commands that pass values starting with `/`, or Git Bash turns them into Windows paths. A Clerk development instance also needs its development origin set to the site address (Clerk Backend API `PATCH /v1/instance` with `development_origin`); without it, Clerk's hosted sign-up and Google or GitHub sign-in cannot return to the site and the browser stops on a blank page.

## 3. Create the first administrator

The database starts empty. Demo data cannot be loaded in production. Accept your own Clerk invitation, copy your Clerk user ID, then run this in the Render service shell:

```sh
node node_modules/tsx/dist/cli.mjs scripts/invite-identity.ts --bootstrap-admin --clerk-user-id user_YOURID --email you@example.com --name "Your Name"
```

Save the printed ID. You need it to invite everyone else.

## 4. Add content

1. **Manage domains:** add each engineering domain.
2. **Admin page:** add syllabus topics.
3. **Create a quiz:** import ten reviewed questions, check them, then publish.
4. **Interview rubrics:** create and publish one per domain.

## 5. Check, then invite

Use invited test accounts on staging first. Check each sign-in method, every role, a quiz from start to result, booking, a résumé upload that survives a new release, sharing and revoking, and a closed account. Restore a database backup into a separate database and record how long it took.

Invite people in stages: about 10 candidates, 2 or 3 interviewers and one employer, then a wider group once interviews finish without data or access problems.

## Privacy requests

Requests appear under **Privacy queue**. Answers are shown to the requester. For a closure or erasure request, **Close this account** removes sign-in, employer access, future interviews, profile, résumé and saved practice, and replaces the name and email. Then delete the person in Clerk and email them. An administrator cannot handle their own request.

## Known gaps

- Finished quiz and interview records, interviewer applications, notifications and audit events are not yet deleted automatically at the ages promised in [ADR 0029](decisions/0029-recommended-pilot-data-policies.md). Closing an account removes the name from finished records but keeps the records. The first deadline is 30 days after launch.
- Restoring an old backup brings back accounts closed since that backup. Close them again before reopening the site.
- Linkus sends no email. Contact people yourself about bookings and changes.
- The built-in interview room, recording and transcripts are off in production.
- Résumés are not scanned for malware and are not part of database backups. Use the host's disk snapshots.
- Quiz questions are imported as JSON.

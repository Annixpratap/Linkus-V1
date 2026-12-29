# Pre-hosting release, backup, and recovery runbook

> Start with [Going live](go-live.md). A container, a Render Blueprint and a health check exist since 2026-12-25 under [ADR 0082](decisions/0082-hosting-readiness.md). No environment has been created.

**Status:** provider-neutral preparation only. No staging or production environment is configured, and no deployment or backup job has been authorized or run.

## Decisions still required before a real pilot

- Hosting provider, production domain, TLS termination, trusted proxy/origin, and staging environment.
- Named release operator, backup owner, restore approver, and incident contact.
- Recovery point objective (RPO), recovery time objective (RTO), backup schedule, encryption/key ownership, and backup retention.
- Candidate data retention/deletion policy, including backups and private résumé files; see the [pilot policy register](pilot-policy-register.md).
- Durable private résumé storage and a coordinated backup/restore process. The current `.local/private-resumes/` adapter is local-only; it is not included in PostgreSQL backups and must not be used for real-candidate data.

Do not interpret this runbook as authorization to create infrastructure, process real data, or deploy.

## Release prerequisites

1. Confirm the release commit and clean CI result for that exact commit. The current dirty local worktree cannot receive a remote CI result.
2. Review changes and migration SQL. Applied migrations are immutable; schema corrections use a new additive migration. Verify backward compatibility of the new application code against the current schema.
3. Confirm production and staging use separate databases, credentials, Clerk instances/Google and GitHub connections, storage, and origins. Staging uses synthetic data only.
4. Confirm an approved private file-storage adapter and tested database/file backup coordination before enabling résumé uploads for real candidates.
5. Confirm production demo login is disabled; Clerk invite-only email/password, Google and GitHub configuration and explicit Linkus provider-ID provisioning are configured and invited test accounts have passed the owner-approved acceptance checks.
6. Confirm approved assessment content and all required P1-06 pilot policy decisions. Open owner decisions remain release blockers.
7. Confirm an accountable operator, current recovery procedure, monitoring/log access and retention, and an incident contact are documented.

## Database backup and restore rehearsal

The commands below are examples for an authorized operator after a provider and retention policy are selected. Use a PostgreSQL service definition backed by the approved secret mechanism; do not place credentials in command arguments, shell history, logs, repository files, or a checked-in `.env`.

### Create a backup

1. Record the environment, database, UTC start time, application release, and migration level in the approved operations record. Do not include candidate records or credentials in the record.
2. Confirm the backup destination is private, encrypted at rest and in transit, access-controlled, and covered by the owner-approved retention period.
3. Set `PGSERVICE` to a service name backed by a protected libpq service configuration. Keep credentials in its protected passfile or the host's approved secret integration:

   ```sh
   pg_dump --format=custom --no-owner --no-privileges --file "$BACKUP_FILE" --dbname="service=$PGSERVICE"
   pg_restore --list "$BACKUP_FILE" >/dev/null
   ```

4. Record the exit status, size, checksum, timestamp, storage location identifier, and access policy. A successful dump command alone is not proof of recoverability.
5. Back up private file storage using the selected provider's approved mechanism and retention policy. Verify database/file consistency for a shared recovery point. The current local résumé adapter has no production backup path.

### Restore rehearsal

1. Restore to an isolated, empty scratch database using separate credentials. Never point a rehearsal at the live application database.
2. Run `pg_restore --exit-on-error --no-owner --no-privileges --dbname="service=$RESTORE_SERVICE" "$BACKUP_FILE"` using a protected service definition. Do not add a `--clean` option to a live or shared database command.
3. Verify expected migration records, schema constraints, row counts for approved synthetic fixtures, and application startup against the scratch database. Check private-file availability separately using the selected storage process.
4. Record duration, errors, checksum, restored migration level, and whether the owner-defined RPO/RTO was met. Do not include personal data in logs or evidence.
5. Only the named restore approver may authorize a real recovery. The recovery target, traffic switch, communication owner, and post-restore reconciliation must be written for the chosen host before a pilot.

No backup schedule, recovery time, or recovery point is claimed until a real rehearsal is completed and reviewed.

## Migration and application release

1. Run the full CI workflow on the exact release commit, including migration deployment against an empty PostgreSQL 17 database, lint, typecheck, tests, production build, and browser workflow.
2. Confirm a current, verified backup and a forward-recovery plan before any production schema change.
3. Deploy application code that remains compatible with the existing schema. Apply reviewed additive migrations once using the release operator's migration credentials and `prisma migrate deploy`; do not run `prisma migrate dev`, `prisma db push`, or seed scripts against production.
4. Confirm migration status, application health, authentication/role access, and a bounded synthetic smoke check before opening traffic. Never create real candidate assessment attempts as a release check.
5. If application code must be rolled back, use only a previously verified version compatible with the already-migrated schema. Do not reverse or edit an applied migration. Fix schema/data issues with a reviewed forward migration and a recovery plan.
6. Record release commit, migration names, operator, UTC timestamps, checks, outcome, and any forward fix. Avoid logging credentials, answer content, résumés, or private interviewer notes.

## Secrets and access

- Keep the Clerk secret key, Google and GitHub OAuth credentials in Clerk Dashboard, database credentials, storage credentials, and backup encryption keys in approved secret storage. The Clerk publishable key is public but must be configured before the Next.js build; configure the Clerk secret key for both build and runtime without committing it or embedding it in a published image. Clerk handles passwords; Linkus never stores them. Keep `AUTH_SECRET` for the local synthetic demo only. Do not place any secret in source control or logs.
- Use separate least-privilege identities for runtime, migrations, backups, and restores. Runtime should not have schema-owner or backup-administrator privileges.
- Rotate credentials through the approved secret manager and verify the previous credential is revoked. Never paste secrets into tickets, chat, handover notes, or command transcripts.
- Restrict backup/restore access and log administrative access without recording secret values or candidate content.
- Redact secrets in deployment logs and verify that emergency/restore credentials remain available to the named operator under the organization's approved recovery process.

## Completion evidence

Before marking operational readiness complete, attach the exact CI run and commit, selected provider/origin, named owners, approved data/backup retention, a successful isolated restore rehearsal with measured RPO/RTO, migration release evidence, secret handling, and incident/recovery contact. Until then P1-07 and the deployment gate remain open.

## References

- [PostgreSQL 17 connection service files](https://www.postgresql.org/docs/17/libpq-pgservice.html)
- [PostgreSQL 17 `pg_dump`](https://www.postgresql.org/docs/17/app-pgdump.html)
- [PostgreSQL 17 libpq connection parameters](https://www.postgresql.org/docs/17/libpq-connect.html)

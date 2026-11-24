# Prompt verification

Reviewed 2026-11-24, Asia/Calcutta. Original prompt preserved unchanged.

The document is principally a product specification, not a collection of provable facts. Its Phase 1 scope is coherent; dashboard descriptions of bookings and human scoring are roadmap items explicitly deferred to Phase 2. High application volumes and recruiter time savings are hypotheses to validate with pilot measurements.

Verified against primary references:

- [Next.js authentication guide](https://nextjs.org/docs/app/guides/authentication): authentication, session management and authorization are separate. Protect services and mutations, not only navigation.
- [Prisma Next.js guide](https://www.prisma.io/docs/guides/frameworks/nextjs): integration is supported; current setup differs from older Prisma examples. Use explicit config and PostgreSQL adapter with Prisma 7.
- [PostgreSQL constraints](https://www.postgresql.org/docs/current/ddl-constraints.html): uniqueness and foreign keys enforce relational integrity. Referencing foreign-key indexes are not automatic; create indexes for relevant access paths. Transactions alone do not prevent every concurrent race; lock attempt mutations.
- [Auth.js RBAC](https://authjs.dev/guides/role-based-access-control): roles can be persisted with sessions; immediate membership revocation still needs live database checks. Auth.js v5 remains beta in the npm registry; this qualification is recorded in ADR 0001.

The quiz formula is correct for positive total points; seven of ten equal-weight correct answers is 70%. The proposed future rubric formula also gives a 0–100 result when ratings lie in 0–4 and weights sum to 100. Neither formula establishes assessment validity, fairness, reviewer agreement or cross-version comparability.

Keep expiry enforcement server-side. Requests/read access lazily finalize expired attempts; a future worker is needed if unattended finalization must occur at the exact deadline. No deployment platform, predictive hiring claim, or legal compliance claim is implied.

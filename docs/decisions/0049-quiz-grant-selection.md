# ADR 0049 · Scope employer quiz reports to the selected grant

Accepted for local development on 2026-12-13 (Asia/Calcutta).

A recruiter may belong to two organizations with different candidate-approved names for the same quiz. Selecting the first active share can show the wrong name. Employer links now identify both result and grant. The service checks the exact pair, publication, expiry, active organization, membership and role on every read. The grant identifier alone confers no access. Revoking and sharing again creates a fresh grant.

Keep the candidate's unqualified history URL. Legacy employer links work only with one matching active share. Repeated, empty or stale selectors fail closed. A selected grant always opens the employer view. Only the owner path reads a profile name. Requiring a grant on every legacy employer link would break existing single-organization bookmarks. Never choose a default organization for an ambiguous link.

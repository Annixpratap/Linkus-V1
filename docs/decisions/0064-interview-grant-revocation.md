# ADR 0064 · Revoke the selected interview permission

Accepted for local synthetic development on 2026-12-14 (Asia/Calcutta). Extends [ADR 0025](0025-interview-review-revisions-and-sharing.md).

Revoking by evaluation and organization could revoke a replacement permission from an old browser tab. Reusing the checks for new shares also prevented withdrawal when an organization became inactive or a report was suspended.

List outstanding permissions independently of published feedback, newest first, in pages of 20. Show the organization, chosen display name, revision and sharing date without disclosing observations or the reason for a suspension. This list describes consent. Employer access still requires a separate eligibility check.

Lock the active candidate and update only the supplied, unrevoked grant owned by that candidate. Record the grant ID in the same transaction. Reject stale and foreign identifiers without writing an audit event or changing the replacement grant. Existing checks still govern new grants, recruiter requests and publication of corrected revisions.

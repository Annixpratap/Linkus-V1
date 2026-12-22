# ADR 0025: Interview review, corrections, calibration and sharing

Date: 2026-11-26 (Asia/Calcutta)
Status: accepted for local synthetic-data engineering under ADR 0018; real-candidate use remains owner-gated.

## Context

P2-06 adds conflict review, reviewer calibration, immutable evaluation corrections and candidate-controlled employer sharing. Existing quiz sharing is intentionally separate from interview evaluations. Existing evaluation submissions are immutable and interviewer observations may contain private information.

## Decision

- An assigned interviewer may declare a potential conflict for a scheduled or completed session with a bounded private explanation. A pending declaration is visible only to the declaring interviewer and administrators, blocks publication and sharing, and is never exposed to candidates or employers. An administrator records a disposition (`CLEARED` or `RECUSED`) with a private note. A recusal requires the existing operator reassignment/cancellation workflow before publication; the system does not infer fault or adjudicate a conflict automatically.
- Corrections create a new immutable evaluation revision with a required reason and copied ratings as a starting point. The prior revision is never edited or deleted. The new revision must be submitted and separately published. Candidate feedback presents the latest published revision for each session; a later unpublished revision does not hide an already published result.
- A candidate can grant or revoke a specific published evaluation revision to an active organization. A grant never follows a correction. Publishing a correction revokes active grants on the superseded revision in the same transaction, so employers do not continue to see stale evidence; the candidate must explicitly share the new revision. Employer interview reads use a dedicated service and DTO that checks active account, active membership, active organization, exact unrevoked grant and published revision on every request. Quiz DTOs remain unchanged. Employer DTOs omit interviewer observations, conflict data and private review notes; rubric descriptions, ratings and the score remain attributable to the selected revision.
- Calibration uses administrator-authored synthetic cases tied to a published rubric version. Approved interviewers submit ratings independently. The workspace reports exact agreement only from at least two distinct reviewers' actual submitted ratings on the same case, rubric version and criterion set. It reports “Insufficient data” below that minimum and invents no threshold, sample or reviewer ranking. Cases and calibration ratings are not employer evidence.
- All sensitive transitions are audited. Row locks and constraints serialize revision creation, conflict disposition, publication and sharing against concurrent changes.

## Alternatives

- Edit a submitted evaluation in place: rejected because it erases the original assessment record.
- Automatically carry grants to a corrected revision: rejected because candidate consent is revision-specific.
- Keep the old revision's active grants after publishing a correction: rejected because the employer could continue to rely on superseded evidence and the candidate feedback surface no longer offers that revision for direct revocation.
- Reuse quiz result sharing or DTOs: rejected because interview evaluation has different permissions, content and privacy semantics.
- Treat calibration agreement as a pass/fail threshold or reviewer ranking: rejected because no owner-approved threshold or validated sample policy exists.
- Reveal observations to employers: deferred; these fields are private by default until the owner approves a disclosure policy.

## Consequences and owner gates

Local synthetic workflows can exercise conflict handling, revisions, exact grants and descriptive calibration without changing quiz sharing. Conflict declaration wording/scope, review authority, candidate disclosure and correction appeal policy, and any employer access to observations require owner approval before real-candidate use. Calibration agreement is descriptive only and is not evidence of assessment validity or interviewer quality. No external messages are sent.

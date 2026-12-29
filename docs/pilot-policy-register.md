# Controlled pilot policy register

> Updated 2026-12-25: [ADR 0082](decisions/0082-hosting-readiness.md) implements privacy answers and account closure. Production intake opens only when a monitored contact is configured. The owner still needs to name the contact and operator.

Prepared: 2026-11-26 (Asia/Calcutta)
Scope: local development with synthetic data. No real-candidate pilot or deployment is authorized.
Status: Owner delegated remaining choices to the recommended policy package in [ADR 0029](decisions/0029-recommended-pilot-data-policies.md). Defaults are recorded. Local-only request intake is implemented under [ADR 0031](decisions/0031-privacy-request-intake.md); production intake remains disabled. Published privacy contact/operator, account closure execution, retention evidence, named question bank/reviewer, accessibility review, and operational gates remain outstanding. P1-06 and real-candidate use remain blocked.

## Owner responses — 2026-11-27

| Area | Owner decision | Remaining detail / implementation status |
| --- | --- | --- |
| Retakes | One attempt per assessment version | Matches existing invariant; no reset process approved. |
| Result validity | Six calendar months from result finalization | At expiry, keep candidate-only historical view, reject new shares, and deny existing employer access. Enforce on every employer read/list/export/share path. |
| Assessment corrections | Do not allow corrections during the pilot | No new assessment correction workflow. This does not alter the separate interview-evaluation revision feature. |
| Extra time | No extra time during the pilot | Matches current published-version time limit behavior. |
| Reviewer conflicts | Declaration/recusal/reassignment across interview review and interviewer-application review; no self-review | Reassignment by a non-conflicted administrator to an authorized, domain-approved reviewer. Application-review recusal is implemented locally under [ADR 0079](decisions/0079-application-review-recusal.md). |
| Assessment correction/accommodation requests | No score-correction or extra-time request workflow in the pilot | Keep a separate privacy/data-rights contact path; “no request access” does not remove personal-data rights. Accessibility review is a real-pilot gate. |
| Retention | Adopt the category-specific schedule in ADR 0029 | Account/profile: active + 30 days after closure; assessments: 12 months from finalization; interviewer applications: 90 days after decision; interview records: 12 months after finalization; notification payloads: 30 days after terminal state; security/access logs: 1 year; backups: maximum 35 days. Implementation design: [retention/deletion design](retention-deletion-design.md). |
| Question approval | Separate reviewed bank and independent subject-matter reviewer required | Actual bank/version and reviewer name remain pending; synthetic seed questions do not meet the gate. |

ADR 0028 records initial owner responses; ADR 0029 records the recommended defaults the owner asked us to choose. These decisions do not authorize real-candidate data or a public pilot.

## Existing local behavior

| Area | Shipped behavior | Evidence |
| --- | --- | --- |
| Attempts | One official attempt per candidate and assessment version; server deadline; expired attempts finalize on next access | Assessment service, unique `(userId, versionId)` constraint |
| Results | Six-month employer sharing period; candidate retains historical view after expiry | `Result.sharingExpiresAt`, result-sharing service and candidate result history |
| Corrections | Published questions stay immutable; a new assessment version does not rewrite old results; no corrected-result revision workflow exists | Publication service, migration invariants |
| Extra time | Every attempt uses the published version's time limit; no candidate-specific allowance exists | Assessment start service |
| Reviewer conflict | Interview-session conflicts have private declarations, admin disposition and reassignment; interviewer application review prohibits self-review | Interview review and administration services |
| Retention | No automatic deletion job or real-data retention policy exists; synthetic data remains local | Current schema and scripts |
| Question bank | All seeded questions are synthetic demonstrations, not an approved hiring assessment | Seed and product limitations |

The owner's local-only OAuth deferral does not approve new assessment policies, real-data collection, or production readiness.

## Original proposal for reference — superseded where owner responses above decide the policy

| Decision | Proposed rule | Implementation required after approval |
| --- | --- | --- |
| Retakes | Keep one attempt per published version for the initial pilot. Exceptional resets require a separate policy and must never overwrite history. | Existing invariant covers the default; no reset operation should be added implicitly. |
| Result validity | Keep the assessment date and version visible, with no automatic expiry or claim that a result is currently valid for hiring. | Existing evidence remains dated; any later expiry needs explicit sharing/read semantics. |
| Corrections | Preserve the original record. Publish an audited corrected revision only after review; original sharing grants do not authorize the revision. | New additive result-revision model, review authority, explanation, new grants, and employer disclosure; do not implement as an update to stored scores. |
| Accommodations | An administrator can approve extra time before an attempt starts, with a recorded reason and audit trail. The candidate cannot supply a trusted deadline. | Add server-side per-candidate/version allowance, permission checks, atomic consumption with attempt creation, and protected reason storage. Already-started attempts need a separately approved rule. |
| Reviewer conflicts | Prohibit self-review and require a reviewer to recuse from a known personal/employment conflict. Reassign to another authorized reviewer. | Conflict declaration and reviewer assignment rules before real application review; never expose private evidence to employers. |
| Retention | Owner must define separate periods for account/profile data, attempts/results and sharing, private application evidence, and audit records, including backup handling. | Inventory foreign keys and immutability rules; define safe deletion/anonymization and audit minimization. No duration is inferred here and no cleanup is authorized. |
| Operations | Owner must name the role/person receiving correction and accommodation requests and approving outcomes. | Document request channel and response expectations; notifications require separate delivery authorization. |
| Question approval | Select a reviewed bank and identify a content reviewer before real candidates are assessed. | Record review/version evidence and interpretation limits. Synthetic examples cannot satisfy this gate. |

## Remaining P1-06 and real-pilot gates

- The initial policy choices and owner-delegated recommended defaults are recorded in ADRs 0028 and 0029. Result-sharing expiry is implemented locally; the retention/deletion architecture review is in `docs/retention-deletion-design.md`.
- Implement privacy/data-rights requests and account closure before any real-candidate use; publish a verified contact and name the responsible operator. No assessment-score correction or extra-time request workflow is offered by the pilot policy.
- Select the actual reviewed assessment bank/version and independent content reviewer. Synthetic questions do not satisfy this gate.
- Complete accessibility/accommodation review, reconcile the immutable interview-evidence policy with deletion requirements, and implement retention plus backup/restore handling as separate reviewed tasks.
- Live identity acceptance remains owner-deferred for local-only development under ADR 0013; a real-account pilot still needs explicit acceptance.

Keep P1-06 and the real-pilot gate open until policy implementation evidence, responsible operators, approved content, privacy contact, accessibility review and operational evidence are complete. A local-only deferral is not approval for a real-candidate pilot.

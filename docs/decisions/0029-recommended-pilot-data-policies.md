# ADR 0029: Adopt conservative pilot data and assessment policies

- Status: Accepted as the recommended local engineering policy; production use remains gated
- Date: 2026-11-27 (Asia/Calcutta)
- Owner: Project owner delegated selection of recommended defaults

## Context

The project owner asked for the remaining pilot choices to follow a recommended approach for a hiring and interview product, rather than another questionnaire. Linkus holds candidate profiles and résumés, timed assessment answers and results, interviewer evidence, reviewer decisions, and share grants. These records can affect employment opportunities and need purpose-limited collection, access, and retention.

The Digital Personal Data Protection Act, 2023 describes erasure when the specified purpose is no longer served, subject to legal retention needs, and separately provides data correction/erasure and grievance rights. The Ministry of Electronics and IT's November 2025 commencement notification schedules sections 3–17 of the Act and Rules 3, 5–16, 22, and 23 to commence eighteen months after publication (May 13, 2027). The applicable law and rules must be checked again before any live pilot. This ADR is a product policy, not legal advice or a compliance certification.

## Decisions

### Assessment lifecycle

- Keep one official attempt per candidate and published assessment version. Do not add exceptional resets without a new policy decision and an auditable history-preserving design.
- A result is eligible for employer use for six calendar months from its finalization time (`Result.createdAt`, created on submission or expiry finalization). Use UTC and calendar-month arithmetic, not a fixed 180-day duration.
- At that expiry, candidate access remains as a clearly labelled historical result. New employer shares are rejected, and existing employer access is denied. Existing share rows remain as historical grant records; they do not confer access after expiry. All employer list, detail, export, and share-creation paths must enforce the same check.
- Retain the historical attempt/result for twelve months from finalization, then erase or irreversibly anonymize candidate-linked attempt, answer, result, and share data. Applicable legal holds or laws may require a documented exception. Assessment definitions and published versions remain immutable.
- Do not permit assessment score/content corrections in the pilot. Preserve submitted evidence and do not silently recalculate historical results. This does not alter the separate interview-evaluation revision workflow.
- Do not grant extra time in the pilot. This decision is a real-candidate readiness risk: do not run an employment-impacting pilot until an accessibility/accommodation review confirms the pilot's lawful and fair scope. It does not prevent ordinary product accessibility improvements.

### Conflicts and requests

- Apply conflict safeguards to both interview evaluation and interviewer-application review: self-review is prohibited; reviewers declare known personal or employment conflicts; a declared conflict blocks review/publication/sharing until resolved; recusal requires reassignment to an appropriately authorized, domain-approved reviewer by an administrator who is not conflicted.
- Do not offer an assessment-score correction or extra-time request workflow in the pilot. Do not describe those requests as monitored or promise their review.
- Keep a separate privacy and data-rights contact path for questions, personal-data correction/erasure requests, and grievances. “No request access” applies to score corrections/accommodations, not to privacy rights. Before real-candidate use, publish a verified business contact and identify the responsible operator; do not invent or publish a personal address as a placeholder.

### Recommended retention schedule

| Data | Recommended retention | Trigger and handling |
| --- | --- | --- |
| Account and candidate profile | While account is active; erase within 30 days after verified account closure | Remove résumé/profile files from active storage promptly. Keep only the minimum security/audit evidence required by applicable policy or law. |
| Assessment attempts, answers, results, and share grants | Twelve months from result finalization; employer use expires at six months | At six months, deny all employer access and new shares while retaining candidate-only historical access. At twelve months, erase or irreversibly anonymize candidate-linked records, unless a documented lawful hold applies. |
| Candidate résumé/profile documents | Until candidate removes them or closes the account; erase within 30 days after account closure | Keep in private storage; no employer access. Do not copy into an interview snapshot unless necessary and explicitly disclosed. |
| Interviewer application evidence and private review notes | 90 days after the application decision is final | Then delete personal evidence; preserve only minimal, access-restricted decision/audit facts where needed. Never expose private notes to employers. |
| Interview sessions, evaluations, ratings, conflict notes and interview shares | 12 months after the session/evaluation is final | Then erase candidate-linked evidence and grants, subject to a documented legal hold. Preserve rubric definitions, not per-candidate ratings/notes. |
| Interview notification payloads | 30 days after delivery or terminal failure/cancellation | Keep only minimal delivery/audit status after expiry; pending retry work is not terminal. |
| Security and access audit logs | One year from each event | Restrict access; avoid answer content, résumé contents, accommodation details, and unnecessary personal data. Recheck applicable legal requirements before launch. |
| Backups | Rolling maximum of 35 days | Encrypt and restrict access. Deleted data may persist only until backup expiry; restoration must replay deletion records before any restored system is exposed. No production backup is authorized by this ADR. |

These are conservative product defaults, not statutory retention periods. Do not retain records past the stated purpose merely because storage is inexpensive. If counsel or the actual operating jurisdiction requires a different period, record the legal basis and superseding decision before launch.

### Assessment content and reviewer

- Synthetic seed questions are for development only and must never be presented as a reviewed hiring assessment.
- Before any real-candidate assessment, select a separate bank and name an independent reviewer with relevant subject-matter expertise who did not author the reviewed items.
- Record the immutable bank/version, blueprint and skill coverage, answer/rubric review, accessibility and bias review, pilot evidence, limitations, and reviewer approval. Do not claim psychometric validation without appropriate evidence.
- No real-candidate bank or reviewer has been identified yet; this remains a launch blocker.

## Consequences and implementation order

- Existing one-attempt and no-extra-time behavior aligns with the decision. Existing interview conflict handling covers session conflicts; application-review conflict handling must be checked against this ADR before live use.
- Implemented in local engineering as P1-06 with additive migration `20261127000600_result_sharing_expiry`: expiry is stored per result and enforced on employer list/detail and share creation; candidates retain historical access. The migration backfills existing results from `createdAt` using PostgreSQL calendar-month arithmetic.
- The retention/deletion architecture review is recorded in [the implementation design](../retention-deletion-design.md). It identified restrictive foreign keys, immutable interview-evidence triggers and non-transactional local file cleanup. The next bounded task is an authenticated privacy/data-rights request and account-closure design; do not execute cleanup before an implementation/migration plan and backup recovery path are approved.
- Retention needs a separate data inventory, additive schema/service changes where required, deletion audit behavior, private-file cleanup, backup lifecycle, and restore safeguards. Never edit an applied migration or delete data without a reviewed recovery plan.
- Published privacy contact, named operator, selected assessment bank/reviewer, and an accessibility review remain real-pilot gates. No policy decision here authorizes a deployment or use of real candidate data.

## References

- [Digital Personal Data Protection Act, 2023 (official Gazette)](https://www.meity.gov.in/static/uploads/2024/02/Digital-Personal-Data-Protection-Act-2023.pdf)
- [DPDP Act commencement notification, November 13, 2025 (official Gazette)](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf)
- [Digital Personal Data Protection Rules, 2025 (official Gazette)](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf)
- [MeitY DPDP rules and policies index](https://www.meity.gov.in/documents/act-and-policies)

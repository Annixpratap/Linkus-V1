# ADR 0028: Record initial pilot policy decisions

- Status: Partially accepted; implementation and pilot readiness remain open
- Date: 2026-11-27 (Asia/Calcutta)
- Owner: Project owner

## Context

P1-06 requires explicit owner policy before implementing real-candidate behavior. On 2026-11-27, the owner answered the first policy questionnaire. Some answers set a direction but lack details required for safe implementation. This record preserves the decisions received without treating unanswered items as approval.

## Decisions received

- **Retakes:** One attempt per assessment version. No exceptional reset process was approved. This matches the existing unique candidate/version invariant.
- **Assessment result validity:** Results expire after six months. The exact expiry anchor and effects on candidate views, new shares, and existing employer grants remain undecided; do not implement expiry until those semantics are recorded.
- **Assessment result corrections:** Do not allow corrections during the pilot. This applies to assessment scores/content corrections under P1-06. It does not change the separate Phase 2 interview-evaluation revision workflow without an explicit owner instruction.
- **Extra time:** No extra time during the pilot. Keep the published assessment time limit as the sole source for attempt deadlines.
- **Reviewer conflicts:** The owner selected declaration and recusal for known conflicts, followed by authorized reassignment. The covered reviewer workflow and the role authorized to reassign still need confirmation. Existing Phase 2 interview conflict handling implements part of this behavior; its presence is not proof that all P1-06 scopes are resolved.
- **Correction/accommodation requests:** No request access during the pilot. Interpret this as no request channel or monitored correction/accommodation request process; confirm if the owner intended a different meaning.
- **Retention:** The owner selected separate periods by data category. Durations for account/profile data, attempts/results/shares, application evidence, audit records, and backups are still required.
- **Question approval:** A reviewed bank and named content reviewer will be provided, but their identities/details are still required. Synthetic seed questions do not satisfy this requirement.

## Consequences and limits

- Existing one-attempt behavior and no-extra-time behavior align with the decisions. Do not add reset or accommodation controls.
- Six-month expiry needs a defined anchor and read/share/revocation behavior before schema or service changes.
- Do not create an assessment correction workflow. Preserve existing records and keep unrelated interview-evaluation revision behavior unchanged.
- Keep retention cleanup and backup expiry disabled until exact periods and deletion/restore behavior are approved.
- Keep P1-06, Phase 1 exit, and the real-candidate pilot gate open until the remaining details, implementations, and evidence are complete.

## Follow-up required

Confirm the result-expiry semantics, reviewer-conflict scope and reassignment role, category-specific retention durations, and the reviewed bank/content reviewer. See the [pilot policy register](../pilot-policy-register.md) and [impact map](../pilot-policy-impact-map.md).

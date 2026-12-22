# ADR 0030: Candidate journey and interview evidence

Date: 2026-11-28 (Asia/Calcutta)
Status: accepted for public explanation and local planning; transcript capture is not implemented or authorized for real candidates.

## Context

The owner wants a candidate-facing path from profile and low-stakes quizzes to a domain interview, a transcript visible to the candidate, and a rating. The previous homepage centered on quizzes and incorrectly described interview scheduling as unavailable. P2-02 through P2-07 already provide local synthetic booking, profile context, human rubric scoring, review, and candidate-controlled sharing. No meeting, recording, or transcription provider is configured.

## Decision

- Explain the candidate path on the public homepage: profile and selected projects, scoped quiz feedback, domain booking, human interview, reviewed evaluation, optional sharing. Label the local synthetic workflow and planned transcription explicitly.
- Keep quiz results and interview evaluations as separate versioned evidence. Quiz performance never changes an interview rating. Employer access remains candidate-granted and scoped to the published result; private résumé, projects, raw notes, and any future transcript are excluded from the employer DTO unless a later explicit policy changes this.
- Use the existing domain-specific, immutable rubric with anchored 0–4 criteria and weights totaling 100. The server calculates the 0–100 score from submitted ratings. A human interviewer records ratings and evidence, and an administrator reviews publication. A score is evidence for human hiring judgment, not a certification or automated hiring decision.
- Do not add Elo or a cross-domain star rank in the pilot. An Elo-like rating needs a defined comparison outcome, calibrated opponents, and enough comparable observations; a single structured interview does not provide those. Candidate-facing UI may show the rubric score and criterion feedback. Reconsider comparative ratings only with validated repeat-interview data, bias review, and a clear interpretation.
- Treat the future transcript as supporting evidence, never as an automatic rating source or a substitute for reviewer observations. If later model-assisted summaries are proposed, validate them against human review, record limits and error rates, and require human approval before publication. Do not infer demographics, facial traits, voice traits, or emotions for scoring.
- Require explicit, recorded consent from candidate and interviewer before any capture. If either declines, continue the interview without capture. Define a provider, private storage, access, retention/deletion, correction/dispute, and operator policy before real recording. A candidate must be able to read their authorized transcript; only assigned authorized reviewers may access it. Meeting links or recording identifiers alone never confer access.

## Alternatives

- Blend quiz score into interview score: rejected because the modes measure different things and quiz content is synthetic, unvalidated demo material.
- Automatically assign a rating from transcript text: rejected because speech-to-text errors and omitted context would become unreviewed assessment decisions.
- Ship a universal Elo or star score immediately: rejected because it would suggest cross-domain comparability that current data cannot support.
- Turn on meeting recording by default: rejected because consent, provider controls, storage and retention are unresolved.

## Consequences

The homepage can explain the intended product without claiming transcript delivery. P2-08 is a future, gated transcript slice after P1 pilot safeguards and provider decisions. Existing quiz and interview score models remain separate. Owners must validate domain rubrics, reviewer agreement, candidate understanding, consent wording, and transcript access before a real-candidate pilot.

Implementation sequence and acceptance criteria: [interview evidence plan](../interview-evidence-plan.md). This decision refines the public explanation in ADR 0005 and the provisional no-recording policy in ADR 0018; it does not enable recording.

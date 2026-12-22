# Interview evidence implementation plan

Updated 2026-12-12. The local two-person media workflow is available for synthetic testing.

## Candidate experience and current state

1. Candidate adds résumé, education and selected projects. **Local synthetic workflow exists** (P2-07); private durable storage is pending.
2. Candidate explores topics and completes a versioned quiz. **Local synthetic workflow exists** (Phase 1). The quiz result is separate from interview scoring.
3. Candidate selects a domain and reserves an available interviewer time. **Local synthetic workflow exists** (P2-02/03). Meeting provider and outbound notifications are not configured.
4. Interviewer runs a structured interview, records 0–4 criterion ratings and observations; admin reviews before publication. **Local synthetic workflow exists** (P2-05/06).
5. Candidate reads the published evaluation and may grant employer access to a scoped result. **Local synthetic workflow exists** (P2-06). No résumé or raw evidence accompanies employer sharing.
6. Local consented WebRTC recording and review are implemented for the candidate and assigned interviewer. [ADR 0040](decisions/0040-local-webrtc-transcription.md) describes the operational limits.

## Next bounded work in roadmap order

The owner chose in-app video, audio and transcript retention. See the [agent spec](interview-transcript-agent-spec.md) for pilot requirements and the README for the synthetic call.

**P1-06 first:** design and implement authenticated privacy/data-rights requests and account closure against the retention design. Name a real operator/contact, establish reviewed question content, live OAuth acceptance, private résumé storage and accessibility review before any real-candidate use. These gates are separate from a locally working page.

**P2-08 design gate:** choose meeting/capture/transcription provider and region, pricing and failure limits, participant consent wording and withdrawal rule, whether source audio is stored, transcript retention/deletion, dispute/correction process, and incident operator. Review applicable law and provider terms for the actual pilot jurisdiction. No default recording.

**P2-08 implementation slices after approval:**

1. Persist per-participant consent and capture state on an interview session. Enforce server-side state transitions; a declined or missing consent prevents capture. Audit consent without storing recording secrets in logs.
2. Use a provider adapter and bounded asynchronous jobs for recording events, transcription, retries, failure states and deletion. Verify webhook signatures and idempotency. Keep media and transcripts in private, encrypted, durable storage with scoped service credentials; store opaque references and metadata in the database.
3. Produce a timestamped, speaker-labeled transcript with provenance, transcript status and version. Expose it only through authorized, no-store candidate/interviewer/admin endpoints; recheck assignment, domain approval, account status and session ownership on every request. Keep it out of employer result DTOs.
4. Let a candidate flag transcription mistakes and request review. Preserve the original and corrected version with audit history. Do not silently rewrite a published evaluation when a transcript changes; use the existing reviewed revision workflow.
5. Add an accessible candidate reader with status, timestamps, speaker labels, correction request and download/delete policy explanation. Show a usable no-transcript state when consent is declined or the provider fails.
6. Verify permissions, consent race conditions, webhook replay, retention/deletion, backup restore and provider failure with synthetic data. Inspect desktop/mobile states. Test transcript quality across accents, jargon and noisy audio before using it as evidence.

## Rating model and measurement

- Start with one domain-specific rubric score from weighted 0–4 anchored criteria. Show criterion feedback and the rubric version/date. No Elo, universal star rating, quiz-interview blending, or automated transcript score.
- Calibrate interviewers on synthetic examples before real use. Track agreement between independent reviewers on the same examples and investigate drift. Do not publish unsupported precision or compare candidates across domains/rubric versions as if scores were equivalent.
- During a consented pilot, measure booking completion, interview completion, transcript availability/error rates, candidate correction requests, reviewer agreement, and candidate comprehension of the score. Review differences across groups where lawful and feasible, and adjust the rubric/process before scaling.

## Release boundary

A polished homepage and passing build do not clear live OAuth, content validity, provider, consent, privacy, accessibility, recovery or owner acceptance gates. Keep all new evidence private by default and retain explicit candidate-controlled employer grants.

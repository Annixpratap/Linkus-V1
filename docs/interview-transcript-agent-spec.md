# P2-08: Interview transcription agent

Date: 2026-12-12 (Asia/Calcutta)
Local synthetic implementation verified on 2026-12-12 under [ADR 0040](decisions/0040-local-webrtc-transcription.md). The in-app relay records one segment per session and transcribes both participant tracks. Production capture remains disabled. The remaining requirements below describe the target pilot workflow.

## Product behavior

A visibly identified agent joins a scheduled interview after both participants explicitly consent. It produces a timestamped, speaker-labeled transcript available to the candidate and authorized assigned reviewers. Show joining, waiting for consent, recording, stopping, processing, ready, partial and failed states. Display gaps when the agent joins late or disconnects; do not promise complete capture.

Declining capture leaves the interview usable. Withdrawal stops capture and invalidates queued starts. New participants require the approved consent policy to be satisfied before capture continues. Existing artifacts follow a separately approved withdrawal/deletion policy.

## Architecture

- Keep authorization and Prisma access in a transcription feature service. Recheck active identity, candidate ownership, current interviewer assignment and approval on every operation. Employers receive no raw transcript or media.
- Add consent records with identity, policy version, decision and timestamp; capture jobs with consent generation, provider reference and lifecycle state; and versioned transcript metadata. Use additive migrations only.
- Workers claim jobs with leases, idempotency keys, bounded retries and an operator failure path. A browser request never directly starts recording.
- A provider adapter handles meeting admission/capture. A speech-to-text API alone cannot join a meeting; microphone access alone cannot reliably capture every participant in an external meeting.
- Authenticate webhooks, deduplicate events and bind each event to a stored job. Reject unrelated or stale events. Store media privately with opaque references; never log transcript contents or recording credentials.
- The reader exposes timestamps, speaker labels, gaps and correction requests. Preserve original and corrected versions. Transcript corrections never silently alter published evaluations.

## Consent race handling

Serialize consent and start transitions per interview. Before provider admission, recheck both current participants' consent, assignment and consent generation. Withdrawal invalidates queued starts and enqueues an idempotent stop. External calls cannot share the database transaction: a late provider start must trigger a compensating stop. Show stop-pending until confirmed; escalate failed stops to the operator. Never automatically restart after withdrawal, cancellation, reassignment or completion.

## AI boundary

Transcription supports human review; it does not assign ratings. Future summaries must cite transcript timestamps, treat spoken instructions as untrusted content and require human review. Do not infer emotions or demographics. Keep existing domain rubric scores and candidate-controlled employer grants unchanged.

## Pending decisions

The owner selected a room inside Linkus using WebRTC, retaining transcript, audio and video. Before integration, resolve signaling/media infrastructure, recording and transcription services, private storage/region, supported languages, cost and duration caps, consent wording, retention length/deletion/backup policy and incident operator. Credentials belong in local environment or secret storage, never chat or source control. The public privacy contact/operator remains pending.

## Implementation and acceptance order

1. Approved consent policy and additive state model; test missing consent, withdrawal, reassignment and concurrent starts.
2. Provider adapter with a synthetic fake; verify webhook replay, reordered events, join failure and stop reconciliation.
3. Private storage and processing pipeline; enforce duration/size limits, retries, gap provenance and deletion intents.
4. Candidate/interviewer reader; verify cross-candidate and employer denial, revoked assignment, mobile layout and keyboard access.
5. Consented synthetic meeting on the chosen provider: both speakers, disconnect, withdrawal, processing failure, transcript access and deletion. Record actual results in the handover.

A mock transcript or successful build is not live capture acceptance. Real-candidate recording remains subject to the roadmap's pilot gates and explicit owner approval.

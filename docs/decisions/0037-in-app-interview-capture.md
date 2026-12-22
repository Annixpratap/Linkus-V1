# ADR 0037: In-app WebRTC interviews with retained media

Date: 2026-12-12 (Asia/Calcutta)
Status: owner-approved product direction; live capture not enabled.

The owner chose interviews inside Linkus using WebRTC and retention of transcript, audio and video. This replaces the pending meeting-platform and artifact choices in the P2-08 spec. External meeting bots and transcript-only retention were alternatives; they do not match the chosen product experience.

Use a recording lifecycle independent of the meeting UI. Both participants must consent before capture. Withdrawal, cancellation, completion or reassignment must stop capture. A delayed provider start after withdrawal requires a compensating stop. Capture cannot silently restart. The initial pure policy module models these transitions; it is not a persistence, authentication or media implementation.

The room still needs an authenticated signaling/media service, connectivity support, server-side recording, private object storage and transcription processing. WebRTC alone supplies none of the retention, consent or transcript workflow. Choose those dependencies before integration, including region, duration/cost caps, retention length and the responsible operator. Existing deployment and real-candidate gates remain active.

Consequences: audio and video increase storage and deletion obligations. Candidate access remains private; employers do not gain media/transcript access. Human rubric scoring remains authoritative. Do not present the four pure-policy tests as proof that an interview is recorded.

# ADR 0039: Participant recording preferences

Date: 2026-12-12 (Asia/Calcutta)
Status: implemented for local synthetic use; capture unavailable.

Expose consent through `/interviews/[sessionId]/recording`, linked from participant schedules. The feature service checks current session ownership and active identity. The server action repeats authorization for writes. Show only the requesting participant's current-policy decision for the current interviewer assignment. Unrelated accounts receive a not-found response.

The page describes intended media capture, private access, withdrawal and incomplete retention terms. It labels local demonstration consent; a later policy version requires a new decision. No device permission is requested. Production access remains disabled.

Alternatives: prechecked or implicit consent does not express a deliberate choice; a recording indicator without media infrastructure misrepresents the product. Separate preferences support honest local verification.

Next: configured media orchestration, authenticated room admission, worker leases/retries, storage and transcription. This UI does not demonstrate recording.

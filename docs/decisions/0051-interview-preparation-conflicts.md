# ADR 0051 · Suspend interview preparation access during blocking conflicts

Accepted for synthetic development on 2026-12-13 (Asia/Calcutta). This narrows [ADR 0026](0026-candidate-interview-profile.md).

A reviewer who has declared a possible conflict should lose access to personal preparation materials while the declaration is reviewed. Simply hiding the link leaves bookmarked downloads available. The workspace hides the link and both profile and PDF queries check the current assignment, active interviewer, domain approval, permitted session state and absence of a blocking conflict. A cleared declaration allows access again if all other conditions still hold. Recusal keeps the old reviewer out. Candidate ownership is unchanged.

The download path selects only the necessary file metadata. If replacement, removal or an absent file interrupts a read, the endpoint returns the same unavailable response as denied access. Other storage errors still surface as failures. No server check can recall previously downloaded copies. The original completed-session rule remains subject to a future retention review.

Professional session rows must supply both declaration availability and pending review state. Optional fields allowed the page to omit the conflict controls entirely. Hide the session start action during a block while keeping the service check authoritative.

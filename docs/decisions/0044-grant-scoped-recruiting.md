# ADR 0044 — Recruiter actions follow individual evidence grants

Accepted for local synthetic use on 2026-12-12 (Asia/Calcutta)

Recruiters can filter by role domain, report type and exact quiz or rubric version. Keep one shared shortlist per organization. Use the grant as the unit of selection to avoid adding a durable candidate directory or combining unlike scores. The same candidate can appear multiple times.

Use conditional transactional writes that recheck active membership, account, publication, quiz expiration, relevant conflicts and grant status. Record state transitions without candidate text. Revocation removes the item from subsequent reads. A re-grant rotates the quiz grant ID and clears recruiter state. Interview revisions already have distinct grants. Repeating a live grant only changes its display name.

Contact means one in-app expression of interest per current grant. Only an employer already allowed to see the evidence can ask. Candidates can accept, decline or withdraw. No discovery, access request, direct message, email disclosure or external notification is enabled.

Timing begins when a recruiter chooses to time a review and ends on saving that grant. Removing it clears the measurement. Team members can finish each other's reviews. The admin median includes idle time and excludes untimed selections. Synthetic figures do not establish actual hiring improvements.

A static private calendar file with a 15-minute alarm gives participants a local reminder without an outbound provider. Calendar clients control alarm behavior. Copies do not sync after cancellation or rescheduling. The file excludes names, meeting links and application identifiers.

Update 2026-12-15: the explicit timed-review control was replaced by starting the timer when a recruiter opens a leaderboard profile ([ADR 0075](0075-friction-reduction-pass.md)).

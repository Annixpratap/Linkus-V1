# ADR 0083 · Simpler workspaces with one next step

Accepted on 2026-12-29 (Asia/Calcutta). The owner said there was too much on each screen, it was hard to tell what to do next, and both the flow and the look were bad. Adjusts the page composition in [ADR 0081](0081-modern-visual-system.md); its tokens, type and rating visuals still apply. Ranking, sharing, permissions, scoring and every employer data boundary are unchanged.

## Decision

- **Candidate home (`/candidate`)** shows one "Your next step" card with one button. The step is derived on the server in this order: an interview ready to join, recruiter requests awaiting a reply, then the five-step journey. Below it: recruiter requests (only when there are some), a compact progress checklist and the next three interviews. The cobalt hero panel and progress dial are removed.
- **Candidate interviews (`/candidate/interviews`)** holds booked sessions, booking and feedback. Booking now redirects here. Older feedback sits behind one "Earlier feedback" disclosure.
- **Candidate quizzes (`/candidate/quizzes`)** holds the quiz catalog and attempt history. Practice and quizzes share a "Mock interview / Quizzes" tab switch.
- **Navigation** for candidates is Home, Profile, Practice, Interviews, Get discovered, plus Interviewing for people who have applied to interview. Becoming an interviewer and privacy requests move to an account menu behind the user's name.
- **Interviewer workspace** is split into tabs: Next up (one line of totals, the actions that need attention, sessions in the next 7 days), Evaluations (one interview open at a time; extra scoring guides, submitted history and further calibration cases folded), Availability and Domains.
- **Employer workspace** has three tabs: Leaderboard, Shortlist and Shared with you. The duplicate domain dropdown and filter form are removed; domain pills remain. Directly shared quiz and interview reports form one list with criteria folded.
- A shared `.tabs` style in `globals.css` serves all three workspaces. The page background is lighter and headings smaller.

## Alternatives

- Keep one long page per role and add more anchors: this was the previous approach and the owner found it confusing.
- A dashboard of summary tiles: adds numbers to read without saying what to do.

## Consequences

Rendered heights at 1440px with the end-to-end test data: candidate home 8,490 to 1,385px, employer 2,452 to 1,258px, interviewer home 34,038 to 1,817px, interviewer evaluations 4,087px. Bookmarks to `/candidate#book` or `/candidate#quizzes` land on the home page instead of the section. Server actions revalidate `/candidate` and `/professional` as layouts so the new sub-pages refresh. Owner visual acceptance remains open.

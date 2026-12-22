# Bounded accessibility review — 2026-11-28

Scope: local synthetic candidate dashboard, profile, privacy request, timed quiz, result sharing and booking controls at 390px. This is a developer review, not a full accessibility audit or accommodation policy approval.

## Evidence

- Playwright opened `/candidate`, `/candidate/profile` and `/account/privacy` after synthetic candidate sign-in. Chrome's accessibility tree exposed named links, buttons, textboxes and selects on all three routes; no unnamed interactive control appeared in the inspected tree.
- Each route had a primary heading and no document-level horizontal overflow at 390px. The privacy form's labels, pending/success feedback and recent request list were rendered; the admin privacy queue was separately inspected at 390px.
- The public landing page was previously inspected at 1440px and 390px, including keyboard focus on Sign in and navigation to both section anchors. Screenshots and script outputs are in ignored `.local/` artifacts, not source control.
- `npm.cmd run lint`, `npm.cmd run typecheck` and the production build passed on this revision after the additive privacy migration.
- A local Chromium keyboard check reproduced focus dropping to the document body when a quiz radio answer saved. After [ADR 0035](decisions/0035-candidate-keyboard-controls.md), focus returned to the selected radio after saving; the first question link was named `Question 1, answered`, the countdown exposed a timer role, and the quiz had no document overflow at 390px. The visible answer focus outline was added at the existing style source. Screenshots are in ignored `.local/` artifacts.
- Booking and result-sharing actions now have target-specific accessible names. The existing synthetic browser suite passed all four workflows after its stale draft and application assertions were corrected. Final lint, typecheck, production build and `git diff --check` passed. The booking page had no open slot in the inspected synthetic account, so a rendered booking button's name was not independently verified in the browser.

## Open review

- Check complete keyboard-only journeys, focus order, zoom/reflow at 200–400%, screen-reader announcements, error recovery, and a rendered booking slot. The timer is below the question list on the 390px quiz screen; review whether its position gives candidates timely notice. A named accessibility reviewer and candidate usability participants have not been selected.
- Review timed assessment accommodations before any employment-impacting pilot. ADR 0029's no-extra-time pilot default is not evidence that this is accessible or lawful for every candidate.
- Evaluate contrast for all state colors and test with assistive technologies on the final hosted revision. Browser tree naming and zero overflow alone do not establish WCAG conformance.

No real-candidate readiness claim follows from this bounded check.

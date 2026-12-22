# ADR 0035: Candidate keyboard controls during assessment saves

Date: 2026-11-28

Status: Accepted for local synthetic development; accessibility acceptance remains open.

## Context

The timed quiz temporarily disables answer controls while saving. In a local Chromium keyboard check, choosing a radio answer moved focus to the document body after the save, leaving keyboard users without a clear position. Number-only question links and repeated booking and sharing buttons also needed target-specific accessible names.

## Decision

Restore focus to the chosen radio answer after its save completes when the browser has dropped focus to the body and the answer is still available. Give question links their number and answered state, and give booking and sharing actions names that identify the slot or organization. Mark the countdown as a timer with live announcements off, so a changing value does not interrupt navigation every second. Add a visible focus outline to the answer option at the existing style source.

## Alternatives considered

- Keep answer controls enabled during saves: this requires a separate request-ordering and conflict policy, beyond this bounded accessibility fix.
- Announce every timer update: this would repeatedly interrupt assistive technology users.
- Rely on button position or nearby headings to distinguish repeated actions: the control name would remain ambiguous when navigated out of context.

## Consequences

The local Chromium check confirmed focus returns to the selected radio after saving, the question link and timer expose the intended names and role, and the existing browser workflows pass. This is a narrow fix, not a WCAG audit. The timer's mobile placement, full keyboard and screen-reader flows, zoom/reflow, accommodations and a rendered booking slot still need review before a real-candidate pilot.

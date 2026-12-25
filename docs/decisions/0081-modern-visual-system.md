# ADR 0081 · Modern visual system

Accepted on 2026-12-25 (Asia/Calcutta). The owner said they did not like the current interface and asked for a modern, engaging one. Supersedes the "Design" section of [ADR 0041](0041-candidate-design-and-ratings.md) and the earlier editorial rules on cards, radii and pill controls. The quiz and project rating rules in ADR 0041 still apply. The owner has not yet accepted the result.

## Decision

- Use DM Sans throughout, with bold headings. Stop loading Newsreader.
- Place white, rounded cards with soft shadows on a pale blue page. Use a brighter cobalt for actions and one yellow accent for the main action on cobalt panels.
- Open the homepage and candidate workspace with a cobalt panel holding the next action. The candidate panel shows real progress through the five steps.
- Give people initials in a coloured circle and give each engineering track an icon. Both are decorative: names and track titles stay in text.
- Draw interview ratings, quiz bands and topic accuracy as bars beside their numbers.
- Allow pill shapes for navigation, filters and status badges. Buttons use a 12px radius.

Ranking, sharing, permissions and scoring are unchanged.

## Alternatives

- Adjust only the palette: the serif headings and ruled lists caused most of the dated look.
- Add a component library: a new dependency and a second styling system for a change that tokens and existing classes could carry.

## Consequences

Tokens and shared classes live in `src/app/globals.css`, page composition in CSS modules, and `Avatar` and `TrackMark` in `src/app/marks.tsx`. The two Newsreader font files and their license in `public/type` are unused and can be removed once the owner accepts the design.

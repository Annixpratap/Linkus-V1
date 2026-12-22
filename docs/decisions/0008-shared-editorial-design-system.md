# ADR 0008: Apply the editorial visual system across shared product UI

Date: 2026-11-25 (Asia/Calcutta)
Status: accepted as implementation direction; owner visual acceptance is pending.

## Context

ADR 0006 established the editorial direction for the public landing page, but the shared stylesheet and workspace-specific inline styles still used gradients, large rounded corners, bright decorative accents and conflicting overrides. That made the product look inconsistent and made future visual edits unreliable.

## Decision

Apply the existing editorial palette and type pairing consistently to shared controls and workspace surfaces. Keep page structure and product behavior intact while replacing old decorative treatment at its source. Use 2px corners for controls and surfaces, keep primary text at 16–18px and meaningful small copy at 14px or larger, reserve evergreen for actions and active state, and use neutral charcoal tones for the illustrative report preview.

## Alternatives

- Keep editorial styling limited to the public landing page: rejected because sign-in and workspaces would remain visually unrelated.
- Add another stylesheet override block: rejected because it perpetuates competing declarations and makes the rendered design hard to reason about.
- Rebuild workspace information architecture during style consolidation: rejected because it expands scope and risks changing working user flows.

## Consequences

Shared CSS and a few page-specific classes replace several inline decorative rules. Responsive rendering must be reviewed across representative routes. The quiz preview and owner visual acceptance remain outstanding; this ADR does not claim the design is complete or authorize Phase 2.

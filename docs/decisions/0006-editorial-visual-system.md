# ADR 0006: Editorial visual system for the public landing page

Date: 2026-11-25 (Asia/Calcutta)
Status: Accepted

Replace the generic cool SaaS treatment on the public landing page with warm paper (#FAF9F6), layered warm surfaces (#F2F0EA), ink (#18181B), muted slate (#52525B), and one restrained evergreen accent (#176B59). Use Newsreader for display headings and DM Sans for UI/body copy. Keep the hero left-aligned beside a precise report preview; use editorial numbered rows, asymmetric two-column sections, and hairline dividers instead of card grids. Buttons and preview surfaces use crisp 2px corners.

Google Fonts are loaded from Google Fonts CSS as explicitly requested. This introduces a network font request and may fall back to Georgia/Arial when unavailable; a self-hosted font conversion can replace it if offline rendering becomes a requirement. Existing workspaces share the palette and tighter corner treatment, while their existing information architecture remains intact.

Alternatives: keep the previous emerald gradient and card treatment (rejected because it conflicts with the requested editorial direction); add decorative illustrations or a UI library (rejected because the product report mockup already communicates the real interface).

# ADR 0005: Public product landing page

Date: 2026-11-25 (Asia/Calcutta)
Status: Accepted

The public root route presents Linkus as a product before asking visitors to sign in. Lead with the problem, candidate-controlled evidence, transparent assessment scope, and role-specific value. Use one primary action to explore the catalog and a distinct sign-in action for existing users and local demos. Keep operational details, sample catalog cards, and workspace links in the signed-in product areas.

Retain the React Server Component architecture. Render static product explanation without fetching the database catalog just to paint the landing page. Include a clearly synthetic report preview and a concise candidate/professional/employer workflow. Do not present future scheduling or AI practice as shipped Phase 1 features. The visual treatment was subsequently updated by [ADR 0006](0006-editorial-visual-system.md).

Alternatives: retain the catalog-heavy homepage (rejected because it obscures product purpose); add a separate marketing application (rejected because the one-app modular monolith is sufficient); introduce a component library (rejected to avoid dependency churn).

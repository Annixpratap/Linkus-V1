# ADR 0003: Multi-domain engineering catalog and production UI refresh

Date: 2026-11-24 (Asia/Calcutta)
Status: Accepted

## Decision and reasons

Expand the Phase 1 catalog beyond AI and Machine Learning to include Frontend Engineering, Backend Engineering, Java Development, Data Structures & Algorithms, and Cloud & DevOps, each with synthetic syllabus topics and a published 10-question assessment version. Keep all existing `ml-v1` IDs and predictable demo keys intact for reproducible verification while giving the additional domains varied synthetic answer keys.

Upgrade the application shell, typography, visual tokens, KPI cards, interactive domain track explorer, quiz attempt navigator, result breakdown meters, and admin/employer/professional views using pure CSS variables and Tailwind CSS without external font or runtime CDN fetches. Avoiding external font downloads keeps production builds deterministic in offline and sandboxed environments.

## Alternatives and consequences

- External UI component libraries or remote Google Fonts: rejected to minimize dependency churn and guarantee offline build reproducibility.
- Expanding into Phase 2 interviewer scheduling or Phase 3 AI practice: rejected to preserve the Phase 1 execution boundary.
- Resetting existing published `ml-v1` data: rejected because published versions are immutable and existing verification depends on `ml-v1`.

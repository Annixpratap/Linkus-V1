# ADR 0007: A shared execution roadmap and phase gates

Date: 2026-11-25 (Asia/Calcutta)
Status: accepted for planning; task completion remains unverified until evidence is recorded.

## Context

The core Phase 1 workflows exist, but repeated UI changes have left competing style rules. The owner requests a detailed handoff that keeps future agents consistent, finishes Phase 1 gaps before Phase 2, and maintains production-quality engineering and documentation.

## Decision

Use root `AGENT_ROADMAP.md` as the execution plan: ordered task IDs, concrete acceptance criteria, the editorial design contract, and gates for later phases. Keep `AGENTS.md` as the canonical durable working agreement, ADRs as decision rationale, and `HN.md/context.md` as dated evidence and handoff. README links these records.

The immediate task is P1-01: consolidate the existing visual system at its source. The design direction remains ADR 0006; this decision does not authorize another visual direction. Implement Phase 2 only after the Phase 1 gate and an instruction within that scope. Explicit owner deferrals remain documented limitations, not successful checks or production-readiness claims.

## Alternatives

- A short chat-only checklist: easy to lose and too ambiguous for later agents.
- A separate instruction file per model: duplicates rules and creates conflicting sources.
- Immediate Phase 2 implementation: leaves known UX and operational gaps unresolved.

## Consequences

Agents must maintain task status and actual verification evidence, preserve existing changes, and work in bounded steps. The roadmap adds documentation upkeep but makes scope and completion reviewable. It provides no incidental authorization to deploy, delete data, purchase services, or send external messages.

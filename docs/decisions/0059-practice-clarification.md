# ADR 0059 · Ask for reasoning before selecting the next practice topic

Accepted for local synthetic use on 2026-12-14 (Asia/Calcutta). Extends [ADR 0053](0053-practice-turn-coverage.md).

In fourteen scenarios, repeating the first study question made the offline coach skip that topic ten times. MiniLM skipped it fourteen times. A higher similarity threshold cannot resolve a verbatim copy. Similarity alone also cannot tell whether someone supports an action or rejects it.

Use local clarification before invoking a coach for the latest reply. Compare normalized questions, detect lists made entirely from the topic vocabulary and recognize explicit opposing English commitments with matching subject, modal verb and action. Ask for a worked example or a decision with supporting evidence. Preserve conditions in the comparison. Different choices for staging and production can be reasonable.

Exclude these turns from later local topic selection. The existing three turns and daily allowance still apply. The optional chat model receives ordinary conversation history on later substantive replies. This check does not establish technical correctness or identify arbitrary paraphrases, omissions or contradictions. No transcript, score, employer signal or additional telemetry is created.

The synthetic checks exercise all fourteen scenarios. They establish regression behavior for these cases only. Independent subject review and evaluation across languages remain open.
